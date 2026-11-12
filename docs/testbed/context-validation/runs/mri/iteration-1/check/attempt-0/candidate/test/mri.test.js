import test from 'node:test';
import assert from 'node:assert/strict';
import mri from '../index.js';

test('parses long options, numeric values, repetition and positional text', () => {
  assert.deepEqual(mri(), { _: [] });
  assert.deepEqual(mri(['12', '--count=2', '--count', '3', '--name', 'oak', '--active']),
    { _: ['12'], count: [2, 3], name: 'oak', active: true });
});
test('short groups, negation and terminator', () => {
  assert.deepEqual(mri(['-abc', 'text', '--no-cache', '--', '-x', '9']),
    { _: ['-x', '9'], a: true, b: true, c: 'text', cache: false });
});
test('types flow through aliases and defaults', () => {
  assert.deepEqual(mri(['-n', '007', '--verbose', 'false', '--on', 'word'], {
    alias: { name: 'n' }, string: 'name', boolean: ['verbose', 'on'], default: { missing: '12', disabled: false }
  }), { _: ['word'], name: '007', n: '007', verbose: false, on: true, missing: '12', disabled: false });
  assert.deepEqual(mri(['--name', '--enabled', 'true'], { default: { name: 'x', enabled: false } }),
    { _: [], name: '', enabled: true });
});
test('unknown callback stops at the first unknown spelling and returns its result', () => {
  const seen = [];
  const answer = { stopped: true };
  assert.equal(mri(['-a', '--wat', '--later'], { alias: { alpha: 'a' }, unknown: s => { seen.push(s); return answer; } }), answer);
  assert.deepEqual(seen, ['--wat']);
});
