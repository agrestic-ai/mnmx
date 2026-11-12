import test from 'node:test';
import assert from 'node:assert/strict';
import dlv from '../index.js';

test('reads dotted and array paths, including literal dotted keys', () => {
  const value = { a: { b: 7 }, 'a.b': 8, list: ['x', { n: 3 }] };
  assert.equal(dlv(value, 'a.b'), 7);
  assert.equal(dlv(value, ['a.b']), 8);
  assert.equal(dlv(value, ['list', 1, 'n']), 3);
});

test('uses default for missing or undefined terminal values', () => {
  assert.equal(dlv({}, 'missing', 'fallback'), 'fallback');
  assert.equal(dlv({ x: undefined }, 'x', 'fallback'), 'fallback');
  assert.equal(dlv({}, 'missing'), undefined);
});

test('preserves all defined falsy and null terminal values', () => {
  const object = { n: null, f: false, z: 0, s: '' };
  for (const key of Object.keys(object)) assert.equal(dlv(object, key, 'fallback'), object[key]);
});

test('nullish root and intermediate safely use default', () => {
  assert.equal(dlv(null, 'a.b', 'fallback'), 'fallback');
  assert.equal(dlv(undefined, 'a', 'fallback'), 'fallback');
  assert.equal(dlv({ a: null }, 'a.b', 'fallback'), 'fallback');
});

test('empty array path returns the original root and nested objects retain identity', () => {
  const nested = {};
  const root = { nested };
  assert.strictEqual(dlv(root, []), root);
  assert.strictEqual(dlv(root, ['nested']), nested);
});

test('does not mutate the input and rejects undefined path', () => {
  const root = Object.freeze({ a: Object.freeze({ b: 7 }) });
  assert.equal(dlv(root, 'a.b'), 7);
  assert.deepEqual(root, { a: { b: 7 } });
  assert.throws(() => dlv(root, undefined), TypeError);
});
