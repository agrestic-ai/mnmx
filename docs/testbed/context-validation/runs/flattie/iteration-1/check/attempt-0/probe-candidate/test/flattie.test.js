import test from 'node:test';
import assert from 'node:assert/strict';
import { flattie } from '../index.js';

test('flattens nested objects and root/nested arrays', () => {
  assert.deepEqual(flattie({ a: { b: 1 }, list: [2, { x: 3 }] }), {
    'a.b': 1, 'list.0': 2, 'list.1.x': 3,
  });
  assert.deepEqual(flattie([1, [2]]), { '0': 1, '1.0': 2 });
});

test('uses custom glue; empty glue selects dot; empty prefix adds no separator', () => {
  assert.deepEqual(flattie({ a: { b: 1 } }, '/'), { 'a/b': 1 });
  assert.deepEqual(flattie({ a: { b: 1 } }, ''), { 'a.b': 1 });
  assert.deepEqual(flattie({ '': { a: 1 } }), { a: 1 });
  assert.deepEqual(flattie({ '': '' }), { '': '' });
});

test('drops nullish leaves by default and preserves them on request', () => {
  const input = { a: null, b: undefined, c: { d: 1 } };
  assert.deepEqual(flattie(input), { 'c.d': 1 });
  const kept = flattie(input, '.', true);
  assert.equal(Object.hasOwn(kept, 'a'), true);
  assert.equal(kept.a, null);
  assert.equal(Object.hasOwn(kept, 'b'), true);
  assert.equal(kept.b, undefined);
});

test('omits array holes by default and represents them as undefined when kept', () => {
  const array = [1, , null];
  assert.deepEqual(flattie(array), { '0': 1 });
  const kept = flattie(array, '.', true);
  assert.deepEqual(Object.keys(kept), ['0', '1', '2']);
  assert.equal(kept['1'], undefined);
  assert.equal(kept['2'], null);
});

test('preserves falsy scalar values, NaN, and function identity', () => {
  const fn = () => {};
  const flat = flattie({ zero: 0, no: false, empty: '', nan: NaN, fn });
  assert.equal(flat.zero, 0);
  assert.equal(flat.no, false);
  assert.equal(flat.empty, '');
  assert.equal(Number.isNaN(flat.nan), true);
  assert.equal(flat.fn, fn);
});

test('empty containers contribute no keys; non-object roots return fresh objects', () => {
  assert.deepEqual(flattie({ a: {}, b: [], c: { d: [] } }), {});
  for (const input of [null, undefined, 0, false, '', Symbol('x'), () => {}]) {
    const first = flattie(input);
    const second = flattie(input);
    assert.deepEqual(first, {});
    assert.notEqual(first, second);
  }
});

test('does not mutate input and returns independent result objects', () => {
  const input = { a: { b: [1, 2] } };
  const before = structuredClone(input);
  const first = flattie(input);
  const second = flattie(input);
  assert.deepEqual(input, before);
  assert.deepEqual(first, second);
  assert.notEqual(first, second);
});
