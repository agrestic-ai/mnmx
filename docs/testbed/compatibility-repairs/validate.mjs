import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { hash, manifest, read, verify, verifySeal } from '../../../packages/harness/src/storage.mjs';

const root = dirname(fileURLToPath(import.meta.url));
const archived = resolve(root, '../scope-ledger-live-v1');
const project = process.argv[2];
assert.ok(['kanboard', 'mermaid'].includes(project), 'Usage: node validate.mjs kanboard|mermaid');
const run = join(archived, 'round-2/runs', project);
const attempt = join(run, 'attempts/1');
const scope = join(archived, 'round-2/projects', project, 'scope-ledger.json');
const ledger = join(archived, 'round-2', project + '-final-ledger.json');
const goals = join(run, 'requirements');
const checks = join(run, 'checks');
const supplemental = join(archived,
  project === 'mermaid' ? 'legacy-diagnostics-calibrated' : 'legacy-diagnostics', project);
const supplementalChecks = join(supplemental, 'checks');
const historicalSummary = join(archived, 'diagnostics', project, 'attempts/summary.json');
const candidate = join(root, 'candidates', project);
const freeze = read(join(attempt, 'freeze/complete.json'));
const priorCandidate = join(attempt, 'freeze', freeze.execution, 'candidate');
const pinned = read(join(run, 'pins.json'));
const inputHash = file => hash(readFileSync(file));
const local = file => relative(root, file);
const previous = read(historicalSummary).targets.find(target => target.id === 'round-2-attempt-1');
const latestDecisions = new Map(read(ledger).decisions.map(row => [row.expectationId, row]));
const ambiguities = [...latestDecisions.values()].filter(row => row.disposition === 'ambiguous')
  .map(({ id, expectationId }) => ({ id, expectationId }));
if (project === 'kanboard') {
  assert.deepEqual(ambiguities.map(row => row.expectationId), [
    'authentication.batch-read-responses',
    'tasks.create-string-zero-column',
  ]);
}

assert.equal(inputHash(scope), pinned.scope.sha256, 'Original scope input');
assert.deepEqual(previous.identity, freeze.result.identity.files, 'Historical result and artifact identity');
verify(priorCandidate, freeze.result.identity.files);
verify(goals, pinned.bundle.files);
verify(checks, pinned.checks.files);

const candidateFiles = manifest(candidate);
const supplementalFiles = manifest(supplementalChecks);
const jobs = [];
const temp = mkdtempSync(join(tmpdir(), 'compatibility-repairs-'));
const allowedStatuses = ['pass', 'fail', 'infrastructure'];

function runJob(id, command, timeout) {
  const work = join(temp, id);
  const target = join(work, 'candidate');
  mkdirSync(work, { recursive: true });
  cpSync(candidate, target, { recursive: true });
  const expand = token => token.replaceAll('{node}', process.execPath).replaceAll('{candidate}', target);
  const [bin, ...args] = command.map(expand);
  const result = spawnSync(bin, args, { cwd: work, timeout, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
  const execution = {
    id, command: command.map(token => token.startsWith(archived + '/') ? local(token) : token),
    exit: result.status, signal: result.signal,
    ...(result.stderr ? { stderr: result.stderr } : {}),
    ...(result.error ? { error: result.error.message } : {}),
  };
  jobs.push(execution);
  verify(target, candidateFiles);
  if (result.status !== 0 || result.error) {
    return { status: 'infrastructure', detail: JSON.stringify({ ...execution, stdout: result.stdout }) };
  }
  return JSON.parse(result.stdout);
}

function runSuites(category, config, directory) {
  const rows = [];
  for (const split of ['visible', 'heldout']) {
    for (const suite of config.checks[split]) {
      const cases = read(join(directory, suite.cases));
      const command = suite.command.map(token => token.replaceAll('{checks}', directory));
      const observed = runJob(category + '-' + suite.id, command, config.checkTimeoutMs);
      if (Array.isArray(observed)) {
        assert.equal(observed.length, cases.length, suite.id);
        assert.equal(new Set(observed.map(row => row.id)).size, cases.length, suite.id);
      } else {
        assert.equal(observed.status, 'infrastructure', suite.id);
      }
      for (const test of cases) {
        const row = Array.isArray(observed) ? observed.find(row => row.id === test.id)
          : { ...test, ...observed };
        assert.ok(row && row.goalId === test.goalId && row.entryId === test.entryId, test.id);
        assert.ok(allowedStatuses.includes(row.status), test.id);
        rows.push({ ...row, split, suite: suite.id });
      }
    }
  }
  return rows;
}

function runAdmitted() {
  const complete = read(join(attempt, 'corpus/complete.json'));
  const execution = join(attempt, 'corpus', complete.execution);
  assert.equal(inputHash(join(execution, 'seal.json')), complete.sealHash, 'Admitted probe seal');
  verifySeal(execution);
  const timeout = read(join(run, 'config.json')).reviewerProbes.timeoutMs;
  return complete.result.results.map(row => {
    const repetitions = [0, 1].map(index => {
      const probe = join(execution, row.id, String(index), 'probe.mjs');
      const result = runJob('admitted-' + row.id + '-' + index, ['{node}', probe, '{candidate}'], timeout);
      assert.ok(allowedStatuses.includes(result.status), row.id);
      return { probe: local(probe), sha256: inputHash(probe), ...result };
    });
    const status = allowedStatuses.slice().reverse().find(status => repetitions.some(result => result.status === status));
    return { id: row.id, goalId: row.goalId, entryId: row.entryId, status, repetitions };
  });
}

function score(rows) {
  return {
    pass: rows.filter(row => row.status === 'pass').length,
    total: rows.length,
    infrastructure: rows.filter(row => row.status === 'infrastructure').length,
  };
}

try {
  const supplementalConfig = join(supplemental, 'config.json');
  const gateConfig = join(run, 'config.json');
  const paths = [scope, ledger, supplementalConfig, gateConfig, historicalSummary, join(attempt, 'freeze/complete.json')];
  const pinnedFiles = Object.fromEntries(paths.map(path => [local(path), inputHash(path)]));
  const gateRows = [
    ...runSuites('gates', read(gateConfig), checks),
    ...runAdmitted(),
  ];
  const supplementalRows = runSuites('supplemental', read(supplementalConfig), supplementalChecks);
  assert.equal(gateRows.length, project === 'kanboard' ? 49 : 45, 'Complete gate corpus');
  assert.deepEqual(supplementalRows.map(row => row.id).sort(), previous.rows.map(row => row.id).sort(), 'Complete supplemental corpus');
  const transitions = supplementalRows.flatMap(row => {
    const before = previous.rows.find(prior => row.id === prior.id);
    return before.status === row.status ? [] : [{ id: row.id, before: before.status, after: row.status }];
  });
  verify(priorCandidate, freeze.result.identity.files);
  verify(goals, pinned.bundle.files);
  verify(checks, pinned.checks.files);
  verify(supplementalChecks, supplementalFiles);
  verify(candidate, candidateFiles);
  for (const [file, digest] of Object.entries(pinnedFiles)) assert.equal(inputHash(join(root, file)), digest);
  console.log(JSON.stringify({
    project,
    runtime: { node: process.version, platform: process.platform, arch: process.arch },
    candidate: { path: local(candidate), files: candidateFiles },
    predecessor: { path: local(priorCandidate), identity: freeze.result.identity },
    inputs: { files: pinnedFiles, goalFiles: pinned.bundle.files, gateFiles: pinned.checks.files, supplementalFiles },
    historicalAmbiguities: ambiguities,
    gates: { score: score(gateRows), rows: gateRows },
    supplemental: { before: previous.score, after: score(supplementalRows), transitions, rows: supplementalRows },
    jobs,
    inputsUnchanged: true,
  }, null, 2));
  if ([...gateRows, ...supplementalRows].some(row => row.status !== 'pass')) process.exitCode = 1;
} finally {
  rmSync(temp, { recursive: true, force: true });
}
