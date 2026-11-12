import test from 'node:test';
import assert from 'node:assert/strict';
import { flattie } from '../index.js';

test('flattens nested objects and arrays with selectable glue', () => {
  const input = { a: [{ b: 1 }, [2, { c: 3 }]] };
  assert.deepEqual(flattie(input), { 'a.0.b': 1, 'a.1.0': 2, 'a.1.1.c': 3 });
  assert.deepEqual(flattie(input, '/'), { 'a/0/b': 1, 'a/1/0': 2, 'a/1/1/c': 3 });
  assert.deepEqual(flattie(input, ''), flattie(input));
  assert.deepEqual(flattie([1, { a: 2 }]), { '0': 1, '1.a': 2 });
});

test('preserves leaves and handles nullish values and holes', () => {
  const fn = () => 4;
  const input = { zero: 0, no: false, blank: '', nan: NaN, fn, nil: null, absent: undefined, array: [, null, undefined, 2] };
  const result = flattie(input);
  assert.deepEqual(result, { zero: 0, no: false, blank: '', nan: NaN, fn, 'array.3': 2 });
  assert.equal(result.fn, fn);
  const kept = flattie(input, '.', true);
  assert.deepEqual(kept, { zero: 0, no: false, blank: '', nan: NaN, fn, nil: null, absent: undefined, 'array.0': undefined, 'array.1': null, 'array.2': undefined, 'array.3': 2 });
  assert.ok(Object.hasOwn(kept, 'array.0'));
});

test('empty paths, containers and roots follow the boundary rules', () => {
  assert.deepEqual(flattie({ '': { a: 1 }, b: { '': 2 }, empty: {}, list: [] }), { a: 1, 'b.': 2 });
  assert.deepEqual(flattie({ '': 3 }), { '': 3 });
  for (const input of [null, undefined, 1, false, 'text', () => {}]) assert.deepEqual(flattie(input), {});
  assert.deepEqual(flattie([{}, []]), {});
});

test('own __proto__ values remain data properties with a normal prototype', () => {
  for (const value of [42, null]) {
    const input = JSON.parse(`{"__proto__":${JSON.stringify(value)}}`);
    const result = flattie(input, '.', true);
    assert.equal(Object.getPrototypeOf(result), Object.prototype);
    assert.ok(Object.hasOwn(result, '__proto__'));
    assert.equal(result.__proto__, value);
  }
});

test('does not mutate the input or share output objects', () => {
  const input = Object.freeze({ a: Object.freeze([Object.freeze({ b: 1 })]) });
  const first = flattie(input);
  const second = flattie(input);
  assert.deepEqual(first, { 'a.0.b': 1 });
  assert.notEqual(first, second);
  first['a.0.b'] = 5;
  assert.equal(second['a.0.b'], 1);
  assert.equal(input.a[0].b, 1);
});
