import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { archive, prepare } from '../scope-ledger-migration-v1/migration.mjs';
import { hash, manifest, read, verify } from '../../../packages/harness/src/storage.mjs';

const root = fileURLToPath(new URL('.', import.meta.url));
assert.ok(process.argv[2], 'Usage: node validate-migrated.mjs INSTALLED_HARNESS_PACKAGE_DIRECTORY');
const installed = resolve(process.argv[2]);
const { normalize } = await import(pathToFileURL(join(installed, 'src/contracts.mjs')));
const version = read(join(installed, 'package.json')).version;
assert.equal(version, '0.5.1');
const priorPath = resolve(root, '../scope-ledger-migration-v1/config-replay.json');
const prior = read(priorPath);
const scratch = mkdtempSync(join(tmpdir(), 'compatibility-migrated-'));
const results = {};

try {
  for (const project of ['kanboard', 'mermaid']) {
    const pinned = read(join(archive, 'round-2/runs', project, 'pins.json'));
    verify(join(installed, 'src'), pinned.harness);
    const directory = join(scratch, project);
    const scope = prepare(project, directory);
    const config = normalize(read(join(directory, 'config.json')), directory);
    const source = join(root, 'candidates', project);
    const candidate = join(directory, 'candidate');
    const files = manifest(source);
    cpSync(source, candidate, { recursive: true });
    const suite = config.checks.visible.find(suite => suite.id === 'retained-visible');
    const [bin, ...args] = suite.command.map(token => token.replaceAll('{node}', process.execPath)
      .replaceAll('{checks}', config.checks.root).replaceAll('{candidate}', candidate));
    const rows = JSON.parse(execFileSync(bin, args, { cwd: directory, encoding: 'utf8', timeout: config.checkTimeoutMs }));
    assert.deepEqual(rows.map(row => row.id), scope.retainedGateIds);
    assert.deepEqual(rows.map(row => row.id), prior[project].rows.map(row => row.id));
    assert.deepEqual(scope.unresolvedExpectationIds, prior[project].unresolvedExpectationIds);
    assert.ok(rows.every(row => row.status === 'pass'));
    verify(candidate, files);
    verify(source, files);
    results[project] = {
      candidateFiles: files,
      migratedScopeSha256: config.scopeLedger.sha256,
      unresolvedExpectationIds: scope.unresolvedExpectationIds,
      retainedBefore: prior[project].rows.filter(row => row.status === 'pass').length,
      retainedAfter: rows.length,
      rows,
    };
  }
  console.log(JSON.stringify({ harness: version, beforeSha256: hash(readFileSync(priorPath)), results }, null, 2));
} finally {
  rmSync(scratch, { recursive: true, force: true });
}
