import { test } from 'node:test';
import assert from 'node:assert/strict';
import dlv from '../index.js';

test('reads nested dotted paths and literal array segments', () => {
  const object = { a: { b: 7, 'b.c': 8 }, list: [{ value: 4 }], '': 3 };
  assert.equal(dlv(object, 'a.b'), 7);
  assert.equal(dlv(object, ['a', 'b.c']), 8);
  assert.equal(dlv(object, ['list', 0, 'value']), 4);
  assert.equal(dlv(object, ''), 3);
});

test('uses default only for missing, undefined or nullish traversal', () => {
  const object = { missingValue: undefined, nil: null, no: false, zero: 0, empty: '' };
  assert.equal(dlv(object, 'absent', 'fallback'), 'fallback');
  assert.equal(dlv(object, 'missingValue', 9), 9);
  assert.equal(dlv(object, 'absent'), undefined);
  for (const key of ['nil', 'no', 'zero', 'empty']) assert.equal(dlv(object, key, 'fallback'), object[key]);
  assert.equal(dlv(null, 'a', 'fallback'), 'fallback');
  assert.equal(dlv(undefined, 'a', 'fallback'), 'fallback');
  assert.equal(dlv(object, 'nil.a', 'fallback'), 'fallback');
});

test('empty array returns the exact root and nested values retain identity', () => {
  const nested = { value: 1 };
  const object = { nested };
  assert.equal(dlv(object, []), object);
  assert.equal(dlv(null, [], 'fallback'), null);
  assert.equal(dlv(undefined, [], 'fallback'), undefined);
  assert.equal(dlv(object, 'nested'), nested);
});

test('does not mutate object or path, and rejects undefined path', () => {
  const object = Object.freeze({ a: Object.freeze({ b: 7 }) });
  const path = Object.freeze(['a', 'b']);
  assert.equal(dlv(object, path), 7);
  assert.deepEqual(path, ['a', 'b']);
  assert.throws(() => dlv(object, undefined), TypeError);
});
