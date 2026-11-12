import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync, symlinkSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {snapshot, compare, main} from './history.mjs';

function git(repo, ...args) {return execFileSync('git', ['-C', repo, ...args], {encoding:'utf8'}).trim();}

test('snapshots deduplicate in Git and compare code without index or worktree changes', () => {
  const repo = mkdtempSync(join(tmpdir(), 'agrestic-history-'));
  try {
    git(repo, 'init', '-q');
    git(repo, 'config', 'user.email', 'test@example.invalid');
    git(repo, 'config', 'user.name', 'Test');
    writeFileSync(join(repo, 'tracked.txt'), 'unchanged\n');
    git(repo, 'add', 'tracked.txt');
    git(repo, 'commit', '-qm', 'base');
    const base = join(repo, 'testbed/projects/demo');
    for (const part of ['generated', 'goals', 'validation']) mkdirSync(join(base, part), {recursive:true});
    writeFileSync(join(base, 'generated/index.js'), 'export const value = 1;\n');
    writeFileSync(join(base, 'goals/goals.json'), '[]\n');
    writeFileSync(join(base, 'validation/probe.mjs'), 'export default true;\n');
    const beforeIndex = git(repo, 'ls-files', '-s');
    const beforeStatus = git(repo, 'status', '--porcelain');
    const a = snapshot({repo, project:'demo', runId:'run-1', model:'model-a'});
    assert.equal(git(repo, 'rev-parse', 'refs/tags/testbed/demo/run-1'), a.commit);
    assert.equal(git(repo, 'show', `${a.tag}:generated/index.js`), 'export const value = 1;');
    assert.equal(git(repo, 'show', `${a.tag}:agrestic-log/run.json`).includes('"model": "model-a"'), true);
    assert.equal(a.snapshotStats.generated.files, 1);
    assert.equal(git(repo, 'ls-files', '-s'), beforeIndex);
    assert.equal(git(repo, 'status', '--porcelain'), beforeStatus);
    assert.throws(() => snapshot({repo, project:'demo', runId:'run-1', model:'model-a'}), /already exists/);
    writeFileSync(join(base, 'generated/index.js'), 'export const value = 2;\nexport const other = true;\n');
    const b = snapshot({repo, project:'demo', runId:'run-2', metadata:{workers:[{model:'model-b', role:'builder'}], result:{passed:1,total:1}}});
    const result = compare({repo, from:a.tag, to:b.tag});
    assert.equal(result.source.changedFiles, 1);
    assert.deepEqual(result.source.files.map(f=>f.path), ['index.js']);
    assert.equal(result.from.metadata.model, 'model-a');
    assert.equal(result.to.metadata.model, 'model-b');
    assert.equal(result.to.metadata.result.passed, 1);
    assert.deepEqual(result.comparability, {sameGoals:true, sameValidation:true});
    writeFileSync(join(base, 'validation/probe.mjs'), 'export default false;\n');
    const c = snapshot({repo, project:'demo', runId:'run-3', model:'model-c'});
    assert.deepEqual(compare({repo, from:b.tag, to:c.tag}).comparability, {sameGoals:true, sameValidation:false});
    const other = join(repo, 'testbed/projects/other');
    for (const part of ['generated', 'goals', 'validation']) mkdirSync(join(other, part), {recursive:true});
    writeFileSync(join(other, 'generated/index.js'), 'x');
    const cross = snapshot({repo, project:'other', runId:'run-1', model:'model-c'});
    assert.throws(() => compare({repo, from:a.tag, to:cross.tag}), /different projects/);
    assert.throws(() => main(['snapshot','demo','--run','run-4','--model','m','--sorce',join(base,'generated')]), /Unknown or repeated option/);
    assert.throws(() => main(['compare',a.tag,c.tag,'--modle','m']), /Unknown or repeated option/);
    assert.equal(git(repo, 'ls-files', '-s'), beforeIndex);
    assert.equal(git(repo, 'status', '--porcelain'), beforeStatus);
  } finally {rmSync(repo, {recursive:true, force:true});}
});

test('snapshot rejects missing attribution and symlinks', () => {
  const repo = mkdtempSync(join(tmpdir(), 'agrestic-history-invalid-'));
  try {
    git(repo, 'init', '-q');
    const base = join(repo, 'testbed/projects/demo');
    for (const part of ['generated', 'goals', 'validation']) mkdirSync(join(base, part), {recursive:true});
    writeFileSync(join(base, 'generated/index.js'), 'x');
    assert.throws(() => snapshot({repo, project:'demo', runId:'x'}), /model name/);
    symlinkSync(join(base, 'generated/index.js'), join(base, 'generated/link.js'));
    assert.throws(() => snapshot({repo, project:'demo', runId:'x', model:'m'}), /Symlink/);
  } finally {rmSync(repo, {recursive:true, force:true});}
});

test('snapshot refuses excluded content and contradictory run metadata', () => {
  const repo = mkdtempSync(join(tmpdir(), 'agrestic-history-boundary-'));
  try {
    git(repo, 'init', '-q');
    const base = join(repo, 'testbed/projects/demo');
    for (const part of ['generated', 'goals', 'validation']) mkdirSync(join(base, part), {recursive:true});
    writeFileSync(join(base, 'generated/index.js'), 'x');
    mkdirSync(join(base, 'generated/node_modules'));
    writeFileSync(join(base, 'generated/node_modules/important.js'), 'y');
    assert.throws(() => snapshot({repo, project:'demo', runId:'x', model:'m'}), /Excluded path present/);
    rmSync(join(base, 'generated/node_modules'), {recursive:true});
    assert.throws(() => snapshot({repo, project:'demo', runId:'x', model:'m', metadata:{project:'other'}}), /project conflicts/);
    assert.throws(() => snapshot({repo, project:'demo', runId:'x', model:'m', metadata:{runId:'other'}}), /run ID conflicts/);
    assert.throws(() => snapshot({repo, project:'demo', runId:'x', model:'m', metadata:{workers:[{model:'n'}]}}), /model conflicts/);
    assert.throws(() => snapshot({repo, project:'demo', runId:'x', metadata:{model:'m',workers:[{model:'n'}]}}), /model conflicts/);
    assert.throws(() => snapshot({repo, project:'demo', runId:'x', model:'m', metadata:{hashes:{source:'wrong'}}}), /generated conflicts with metadata hash/);
    mkdirSync(join(base, 'generated/runs'));
    writeFileSync(join(base, 'generated/runs/important.js'), 'y');
    const entry = snapshot({repo, project:'demo', runId:'with-runs', model:'m'});
    assert.equal(git(repo, 'show', `${entry.tag}:generated/runs/important.js`), 'y');
  } finally {rmSync(repo, {recursive:true, force:true});}
});

test('snapshot tags SHA-256 object repositories', (t) => {
  const repo = mkdtempSync(join(tmpdir(), 'agrestic-history-sha256-'));
  try {
    try {git(repo, 'init', '-q', '--object-format=sha256');}
    catch {t.skip('Git SHA-256 object format unavailable'); return;}
    const base = join(repo, 'testbed/projects/demo');
    for (const part of ['generated', 'goals', 'validation']) mkdirSync(join(base, part), {recursive:true});
    writeFileSync(join(base, 'generated/index.js'), 'x');
    const entry = snapshot({repo, project:'demo', runId:'sha256', model:'m'});
    assert.equal(entry.commit.length, 64);
    assert.equal(git(repo, 'rev-parse', 'refs/tags/testbed/demo/sha256'), entry.commit);
  } finally {rmSync(repo, {recursive:true, force:true});}
});
