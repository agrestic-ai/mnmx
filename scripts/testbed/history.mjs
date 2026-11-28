/** Compact, immutable testbed snapshots in the checkout's Git object database. */
import {execFileSync} from 'node:child_process';
import {readFileSync, readdirSync, lstatSync, existsSync, realpathSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join, resolve, relative} from 'node:path';
import {fileURLToPath} from 'node:url';

const defaultRepo = fileURLToPath(new URL('../../', import.meta.url));
const excluded = new Set(['.git', 'node_modules', '.cache', '__pycache__', 'test-results', 'playwright-report', '.work', '.DS_Store']);
const safePart = value => typeof value === 'string' && /^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(value) && value !== '.' && value !== '..';

function git(repo, args, input) {
  return execFileSync('git', ['-C', repo, ...args], {
    input, encoding: input === undefined ? 'utf8' : undefined,
    maxBuffer: 16 * 1024 * 1024,
    env: {...process.env, GIT_AUTHOR_NAME: 'mnmx Testbed', GIT_AUTHOR_EMAIL: 'testbed@mnmx.invalid', GIT_COMMITTER_NAME: 'mnmx Testbed', GIT_COMMITTER_EMAIL: 'testbed@mnmx.invalid'},
    stdio: ['pipe', 'pipe', 'pipe'],
  });
}
function output(repo, args, input) {return String(git(repo, args, input)).trim();}
function tree(repo, directory, stats) {
  if (!existsSync(directory) || !lstatSync(directory).isDirectory()) throw Error(`Snapshot input must be a real directory: ${directory}`);
  const entries = [];
  for (const entry of readdirSync(directory, {withFileTypes: true}).sort((a,b) => Buffer.compare(Buffer.from(a.name), Buffer.from(b.name)))) {
    const path = join(directory, entry.name);
    if (excluded.has(entry.name)) throw Error(`Excluded path present in snapshot input: ${path}`);
    if (entry.isSymbolicLink()) throw Error(`Symlink not allowed in testbed snapshot: ${path}`);
    if (entry.isDirectory()) {
      const child = tree(repo, path, stats);
      entries.push(`040000 tree ${child}\t${entry.name}\0`);
    } else if (entry.isFile()) {
      const bytes = readFileSync(path);
      const oid = output(repo, ['hash-object', '-w', '--stdin'], bytes);
      const mode = lstatSync(path).mode & 0o111 ? '100755' : '100644';
      entries.push(`${mode} blob ${oid}\t${entry.name}\0`);
      stats.files++;
      stats.bytes += bytes.length;
    } else throw Error(`Unsupported snapshot entry: ${path}`);
  }
  return output(repo, ['mktree', '-z'], Buffer.from(entries.join('')));
}
// Match generation-log's manifest hash, including its locale ordering, so
// caller-reported source and validator identities can be checked against bytes.
function sourceHash(directory) {
  const files = {};
  function walk(path) {
    for (const entry of readdirSync(path, {withFileTypes:true}).sort((a,b) => a.name.localeCompare(b.name))) {
      const child = join(path, entry.name);
      if (entry.isDirectory()) walk(child);
      else if (entry.isFile()) files[relative(directory, child)] = createHash('sha256').update(readFileSync(child)).digest('hex');
    }
  }
  walk(directory);
  return createHash('sha256').update(JSON.stringify(files)).digest('hex');
}
function jsonBlob(repo, value) {
  return output(repo, ['hash-object', '-w', '--stdin'], Buffer.from(JSON.stringify(value, null, 2) + '\n'));
}
function ensureRepo(repo) {
  const path = resolve(repo);
  const top = output(path, ['rev-parse', '--show-toplevel']);
  if (realpathSync(top) !== realpathSync(path)) throw Error(`Expected repository root, got ${path}`);
  return path;
}

/** Writes objects plus one lightweight tag; never touches the index or working tree. */
export function snapshot({repo=defaultRepo, project, runId, model, sourceDirectory, goalsDirectory, validationDirectory, metadata={}}) {
  repo = ensureRepo(repo);
  if (!safePart(project) || !safePart(runId)) throw Error('Project and run ID must be safe tag components');
  if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata)) throw Error('Snapshot metadata must be an object');
  if (metadata.project !== undefined && metadata.project !== project) throw Error('Snapshot project conflicts with metadata');
  if (metadata.runId !== undefined && metadata.runId !== runId) throw Error('Snapshot run ID conflicts with metadata');
  const reportedModel = metadata.workers?.find(worker => worker.model)?.model;
  if (model !== undefined && reportedModel !== undefined && model !== reportedModel) throw Error('Snapshot model conflicts with metadata');
  if (model !== undefined && metadata.model !== undefined && model !== metadata.model) throw Error('Snapshot model conflicts with metadata');
  if (reportedModel !== undefined && metadata.model !== undefined && reportedModel !== metadata.model) throw Error('Snapshot model conflicts with metadata');
  model ??= reportedModel ?? metadata.model;
  if (typeof model !== 'string' || !model.trim()) throw Error('Snapshot requires a model name');
  const tag = `testbed/${project}/${runId}`;
  const ref = `refs/tags/${tag}`;
  git(repo, ['check-ref-format', ref]);
  try {git(repo, ['show-ref', '--verify', '--quiet', ref]); throw Error(`Snapshot tag already exists: ${tag}`);}
  catch (error) {if (error.message?.startsWith('Snapshot tag already exists:')) throw error; if (error.status !== 1) throw error;}
  const base = join(repo, 'testbed', 'projects', project);
  const dirs = {generated: resolve(sourceDirectory ?? join(base, 'generated')), goals: resolve(goalsDirectory ?? join(base, 'goals')), validation: resolve(validationDirectory ?? join(base, 'validation'))};
  const snapshotStats = {};
  const roots = [];
  for (const [name, directory] of Object.entries(dirs)) {
    const before = sourceHash(directory);
    const stats = {files: 0, bytes: 0};
    const oid = tree(repo, directory, stats);
    const after = sourceHash(directory);
    if (after !== before) throw Error(`Snapshot ${name} changed while archiving`);
    snapshotStats[name] = stats;
    roots.push(`040000 tree ${oid}\t${name}\0`);
    const claimed = metadata.hashes?.[name === 'generated' ? 'source' : name];
    if (claimed !== undefined && claimed !== null && claimed !== after) throw Error(`Snapshot ${name} conflicts with metadata hash`);
  }
  if (!snapshotStats.generated.files) throw Error('Generated source is empty; no snapshot created');
  const record = {...metadata, schemaVersion: metadata.schemaVersion ?? 1, project, runId, model, snapshotStats};
  const log = jsonBlob(repo, record);
  const logTree = output(repo, ['mktree', '-z'], Buffer.from(`100644 blob ${log}\trun.json\0`));
  roots.push(`040000 tree ${logTree}\tmnmx-log\0`);
  const rootTree = output(repo, ['mktree', '-z'], Buffer.from(roots.join('')));
  const commit = output(repo, ['commit-tree', rootTree, '-m', `testbed ${project} ${runId} (${model})`]);
  // The old-object precondition makes the tag immutable even under concurrent writers.
  const objectFormat = output(repo, ['rev-parse', '--show-object-format']);
  git(repo, ['update-ref', ref, commit, '0'.repeat(objectFormat === 'sha256' ? 64 : 40)]);
  return {tag, commit, tree: rootTree, snapshotStats};
}

function resolveCommit(repo, ref) {
  if (typeof ref !== 'string' || !ref) throw Error('Comparison requires two refs');
  return output(repo, ['rev-parse', '--verify', '--end-of-options', `${ref}^{commit}`]);
}
function readMetadata(repo, commit) {
  // Immutable snapshot tags retain the directory name used when they were written.
  const log = output(repo, ['ls-tree', '--name-only', commit, 'mnmx-log']) || 'agrestic-log';
  return JSON.parse(output(repo, ['show', `${commit}:${log}/run.json`]));
}

/** Returns code change counts and the two recorded, caller-reported run metrics. */
export function compare({repo=defaultRepo, from, to}) {
  repo = ensureRepo(repo);
  const oldCommit = resolveCommit(repo, from), newCommit = resolveCommit(repo, to);
  const oldMeta = readMetadata(repo, oldCommit), newMeta = readMetadata(repo, newCommit);
  if (oldMeta.project !== newMeta.project) throw Error(`Cannot compare different projects: ${oldMeta.project} and ${newMeta.project}`);
  const comparability = {
    sameGoals: output(repo, ['rev-parse', `${oldCommit}:goals`]) === output(repo, ['rev-parse', `${newCommit}:goals`]),
    sameValidation: output(repo, ['rev-parse', `${oldCommit}:validation`]) === output(repo, ['rev-parse', `${newCommit}:validation`]),
  };
  const data = git(repo, ['diff', '--no-renames', '--numstat', '-z', `${oldCommit}:generated`, `${newCommit}:generated`]);
  const files = [];
  for (const row of String(data).split('\0').filter(Boolean)) {
    const [added, deleted, ...path] = row.split('\t');
    files.push({path: path.join('\t'), added: added === '-' ? null : Number(added), deleted: deleted === '-' ? null : Number(deleted)});
  }
  const totals = {changedFiles: files.length, addedLines: files.reduce((n,f) => n + (f.added ?? 0), 0), deletedLines: files.reduce((n,f) => n + (f.deleted ?? 0), 0), binaryFiles: files.filter(f => f.added === null).length};
  return {from: {ref: from, commit: oldCommit, metadata: oldMeta}, to: {ref: to, commit: newCommit, metadata: newMeta}, comparability, source: {...totals, files}};
}

function parseOptions(args, allowed) {
  const options = {};
  for (let i=0; i<args.length; i+=2) {
    if (!args[i]?.startsWith('--') || !args[i+1]) throw Error(`Invalid option: ${args[i] ?? ''}`);
    const name = args[i].slice(2);
    if (!allowed.has(name) || Object.hasOwn(options, name)) throw Error(`Unknown or repeated option: ${args[i]}`);
    options[name] = args[i+1];
  }
  return options;
}
export function main(args=process.argv.slice(2)) {
  const [command, ...rest] = args;
  if (command === 'snapshot') {
    const [project, ...flags] = rest;
    const o = parseOptions(flags, new Set(['run', 'model', 'source', 'metadata', 'repo']));
    if (!safePart(project)) throw Error('Usage: history.mjs snapshot PROJECT --run RUN_ID --model MODEL [--source DIR] [--metadata JSON] [--repo DIR]');
    const metadata = o.metadata ? JSON.parse(readFileSync(resolve(o.metadata), 'utf8')) : {};
    console.log(JSON.stringify(snapshot({repo: o.repo, project, runId: o.run ?? metadata.runId, model: o.model, sourceDirectory: o.source, metadata}), null, 2));
  } else if (command === 'compare') {
    const [from, to, ...flags] = rest;
    const o = parseOptions(flags, new Set(['repo']));
    console.log(JSON.stringify(compare({repo: o.repo, from, to}), null, 2));
  } else throw Error('Usage: history.mjs snapshot PROJECT --run RUN_ID --model MODEL [--source DIR] [--metadata JSON] [--repo DIR]; compare REF REF [--repo DIR]');
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {main();} catch (error) {console.error(error.message); process.exitCode = 1;}
}
