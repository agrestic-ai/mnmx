import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {chmodSync, mkdirSync, mkdtempSync, readFileSync, statSync, writeFileSync, rmSync, symlinkSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join} from 'node:path';
import {cloneTree, hash} from '../src/storage.mjs';
import {candidateIdentity} from '../src/review-evidence.mjs';
import {verifyCopy} from '../src/candidate.mjs';

const files = {
  'plain.py': [0o644, 'print("hi")\n'],
  'tool.sh': [0o755, '#!/bin/sh\nexit 0\n'],
  'group.txt': [0o664, 'shared\n'],
  'sub/data.txt': [0o640, 'data\n'],
};

function makeSource(root) {
  const source = join(root, 'source');
  mkdirSync(source);
  for (const [name, [mode, body]] of Object.entries(files)) {
    const path = join(source, name);
    mkdirSync(dirname(path), {recursive: true});
    writeFileSync(path, body);
    chmodSync(path, mode);
  }
  return source;
}

test('cloneTree preserves source modes and bytes under a restrictive umask', t => {
  const previous = process.umask(0o077);
  t.after(() => process.umask(previous));
  const root = mkdtempSync(join(tmpdir(), 'mnmx-verify-copy-'));
  t.after(() => rmSync(root, {recursive:true, force:true}));
  const source = makeSource(root);
  const copy = join(root, 'copy');
  cloneTree(source, copy);
  for (const [name, [mode, body]] of Object.entries(files)) {
    assert.equal(statSync(join(copy, name)).mode & 0o777, mode, 'mode of ' + name);
    assert.equal(readFileSync(join(copy, name), 'utf8'), body, 'bytes of ' + name);
  }
  assert.equal(candidateIdentity(copy).digest, candidateIdentity(source).digest);
  assert.equal(process.umask(), 0o077, 'cloneTree must not widen the process umask');
});

test('the retained digest still detects a copy that keeps only bytes', t => {
  const previous = process.umask(0o077);
  t.after(() => process.umask(previous));
  const root = mkdtempSync(join(tmpdir(), 'mnmx-verify-copy-'));
  t.after(() => rmSync(root, {recursive:true, force:true}));
  const source = makeSource(root);
  // Emulate a copy fallback that creates files under the umask: identical bytes, stripped modes.
  const lossy = join(root, 'lossy');
  for (const name of Object.keys(files)) {
    mkdirSync(dirname(join(lossy, name)), {recursive: true});
    writeFileSync(join(lossy, name), files[name][1]);
  }
  const identity = candidateIdentity(source), drifted = candidateIdentity(lossy);
  assert.deepEqual(drifted.files, identity.files, 'the bytes are intact');
  assert.notDeepEqual(drifted.modes, identity.modes, 'the modes were stripped');
  assert.notEqual(drifted.digest, identity.digest, 'a mode-only drift changes the digest');
});

test('a failing candidate suite still yields a full result and an independent baseline check', async t => {
  const previous = process.umask(0o077);
  t.after(() => process.umask(previous));
  const root = mkdtempSync(join(tmpdir(), 'mnmx-verify-copy-'));
  t.after(() => rmSync(root, {recursive:true, force:true}));
  const source = makeSource(root);
  const run = join(root, 'run');
  mkdirSync(join(run, 'baseline'), {recursive: true});
  writeFileSync(join(run, 'baseline', 'input.txt'), 'retained\n');
  const config = {run, files: {'input.txt': hash(readFileSync(join(run, 'baseline', 'input.txt')))},
    verifierEnv: {}, scratchEnv: [], captures: {}, commandTimeoutMs: 60000,
    loopCheck: [process.execPath, '-e', 'process.exit(0)'],
    replayCases: [
      {id: 'good', input: 'input.txt', command: [process.execPath, '-e', 'console.log(JSON.stringify({answer:42}))'], assert: {answer: 42}},
      {id: 'bad', input: 'input.txt', command: [process.execPath, '-e', 'console.log(JSON.stringify({answer:41}))'], assert: {answer: 42}},
    ]};
  const failed = await verifyCopy(config, source, run, true, Date.now() + 60000);
  assert.equal(failed.passed, false);
  assert.deepEqual(failed.results.map(r => [r.id, r.passed]), [['case-good', true], ['case-bad', false]]);
  assert.ok(failed.results.every(r => r.directory.startsWith(failed.directory)));
  const baseline = await verifyCopy(config, source, run, 'loop', Date.now() + 60000);
  assert.equal(baseline.passed, true, 'the project check runs independently of the candidate suite');
  assert.equal(baseline.results.length, 1);
});

test('a link is rejected without changing its target', t => {
  const root = mkdtempSync(join(tmpdir(), 'mnmx-link-'));
  t.after(() => rmSync(root, {recursive:true, force:true}));
  const source = makeSource(root), outside = join(root, 'outside');
  writeFileSync(outside, 'private');
  chmodSync(outside, 0o600);
  symlinkSync(outside, join(source, 'link'));
  assert.throws(() => cloneTree(source, join(root, 'copy')), /materialized copy/);
  assert.equal(statSync(outside).mode & 0o777, 0o600);
});
