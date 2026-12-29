import {candidateIdentity, verifierReceipt} from './review-evidence.mjs';
import {spawnSync} from 'node:child_process';
import {mkdirSync, mkdtempSync, readFileSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {isDeepStrictEqual} from 'node:util';
import {argv, execute} from './process.mjs';
import {cloneTree, hash, manifest, save} from './storage.mjs';
import {reviewScope} from './critique-project.mjs';

export function candidateOptions(spec = {}) {
  if (!Array.isArray(spec?.include) || !spec.include.length) throw Error('candidate.include must list project source paths');
  const scope = reviewScope({include:spec.include, exclude:spec.exclude ?? []});
  const scratchEnv = spec.scratchEnv ?? [];
  if (!Array.isArray(scratchEnv) || scratchEnv.some(k => typeof k !== 'string' || !/^[A-Z_][A-Z0-9_]*$/.test(k))) throw Error('Invalid candidate.scratchEnv');
  return {scope, scratchEnv};
}

export function inspectCases(specs = [], files) {
  if (!Array.isArray(specs)) throw Error('Expected replayCases array');
  const ids = new Set();
  for (const c of specs) {
    if (typeof c?.id !== 'string' || !/^[a-zA-Z0-9][\w-]*$/.test(c.id) || ids.has(c.id) ||
        !Object.hasOwn(files, c.input) || !c.assert || typeof c.assert !== 'object' || Array.isArray(c.assert) || !Object.keys(c.assert).length) {
      throw Error('Each retained case needs a unique ID, included input file and named assertions');
    }
    argv(c.command, {});
    ids.add(c.id);
  }
  return specs;
}

export function patchBetween(run, before, after, path) {
  const result = spawnSync('git', ['diff','--no-index','--no-ext-diff','--no-textconv','--binary','--',before,after], {cwd:run, maxBuffer:128*1024*1024});
  if (result.error || ![0,1].includes(result.status)) throw Error('Cannot export candidate patch: ' + (result.error ?? result.stderr));
  writeFileSync(path, result.stdout);
  return result.status === 1;
}

// baseline true: replay cases only. baseline 'loop': the project check only, on an unchanged copy.
// An interruption (SIGINT, SIGTERM or an abort request) says nothing about a check, so it is no result.
export const interruptedBy = error => error === 'Run aborted' || /^Process failed: (interrupted|aborted);/.test(error ?? '');

export async function verifyCopy(config, source, parent, baseline, deadline) {
  const dir = mkdtempSync(join(parent, baseline ? 'baseline-check-' : 'candidate-check-'));
  const identity = candidateIdentity(source);
  const results = [];
  async function check(id, command, spec) {
    const root = join(dir, id);
    mkdirSync(root);
    const workspace = join(root, 'workspace'), scratch = join(root, 'scratch');
    cloneTree(source, workspace);
    if (candidateIdentity(workspace).digest !== identity.digest) throw Error('Verification copy differs from retained candidate');
    mkdirSync(scratch);
    const env = {...config.verifierEnv,...Object.fromEntries(config.scratchEnv.map(key => [key, scratch]))};
    if (Object.keys(config.captures ?? {}).length) {
      env.MNMX_CAPTURES = join(scratch,'captures');
      mkdirSync(env.MNMX_CAPTURES);
      for (const capture of Object.values(config.captures)) {
        const bytes = readFileSync(capture.path);
        if (hash(bytes) !== capture.sha256) throw Error('Capture checksum mismatch: '+capture.id);
        writeFileSync(join(env.MNMX_CAPTURES,capture.request.id),bytes);
      }
    }
    const values = {workspace, scratch, node:process.execPath};
    const row = {id, directory:root, passed:false};
    if (spec) {
      values.baseline = join(config.run, 'baseline');
      values.input = join(values.baseline, spec.input);
      const bytes = readFileSync(values.input);
      if (hash(bytes) !== config.files[spec.input]) throw Error('Retained input changed: ' + spec.input);
      values.input = join(scratch, 'retained-input');
      writeFileSync(values.input, bytes);
      row.inputHash = config.files[spec.input];
    }
    try {
      const timeoutMs = Math.min(config.commandTimeoutMs, deadline - Date.now());
      if (timeoutMs <= 0) throw Error('Elapsed time limit reached');
      const output = await execute(argv(command, values), {cwd:workspace, env, dir:root, timeoutMs});
      if (spec) {
        row.actual = JSON.parse(output);
        row.assertions = Object.entries(spec.assert).map(([key, expected]) => ({
          key, expected, passed:row.actual != null && Object.hasOwn(row.actual,key) && isDeepStrictEqual(row.actual[key],expected),
        }));
      }
      row.passed = row.assertions?.every(a => a.passed) ?? true;
    } catch (error) { row.error = error.message; }
    Object.assign(row,verifierReceipt(root,argv(command,values),env));
    results.push(row);
  }
  if ((!baseline || baseline === 'loop') && config.loopCheck) await check('verification', config.loopCheck);
  for (const spec of baseline === 'loop' ? [] : config.replayCases) {
    if (results.some(row => interruptedBy(row.error))) break;
    await check('case-' + spec.id, spec.command, spec);
  }
  const result = {directory:dir, files:identity.files, candidateDigest:identity.digest, passed:results.every(r => r.passed), results};
  save(join(dir, 'result.json'), result);
  return result;
}
