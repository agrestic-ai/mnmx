import test from 'node:test';
import assert from 'node:assert/strict';
import objstr from '../index.js';

test('selects truthy keys with no spacing artifacts', () => {
  assert.equal(objstr({ on: true, off: false, count: 2, zero: 0, negzero: -0, empty: '', nil: null, missing: undefined, nan: NaN }), 'on count');
});

test('objects, arrays and functions are truthy; values are not serialized', () => {
  assert.equal(objstr({ object: {}, array: [], fn() {}, text: 'x' }), 'object array fn text');
});

test('handles empty and specified nullish/boolean inputs', () => {
  for (const value of [{}, null, undefined, true, false]) assert.equal(objstr(value), '');
});

test('emits keys literally, including Unicode, hyphens and whitespace', () => {
  const key = 'café-名 with space';
  assert.equal(objstr({ [key]: 1, 'two-words': true }), `${key} two-words`);
});

test('uses JavaScript property order: integer keys, then string insertion order', () => {
  const value = {};
  value.z = true;
  value['10'] = true;
  value['2'] = true;
  value.a = true;
  assert.equal(objstr(value), '2 10 z a');
});

test('includes inherited enumerable keys after own keys and skips non-enumerable/symbols', () => {
  const proto = { inherited: true, shadowed: true };
  Object.defineProperty(proto, 'hidden', { value: true, enumerable: false });
  const value = Object.create(proto);
  value.own = true;
  value.shadowed = false;
  value[Symbol('symbol')] = true;
  assert.equal(objstr(value), 'own inherited');
});

test('does not mutate inputs and re-reads current truthiness on each call', () => {
  const value = { first: true, second: false };
  const keys = Reflect.ownKeys(value);
  assert.equal(objstr(value), 'first');
  assert.deepEqual(Reflect.ownKeys(value), keys);
  value.first = 0;
  value.second = [];
  assert.equal(objstr(value), 'second');
});
