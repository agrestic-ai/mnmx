import test from 'node:test';
import assert from 'node:assert/strict';
import { dset } from './index.js';

test('creates nested objects and arrays from string and array paths', () => {
  const obj = {};
  assert.equal(dset(obj, 'a.b.c', 3), undefined);
  dset(obj, ['rows', 0, 'cells', 1], 'x');
  assert.deepEqual(obj, { a: { b: { c: 3 } }, rows: [{ cells: [, 'x'] }] });
});

test('selects arrays for large integer keys including beyond safe integer range', () => {
  for (const index of [2 ** 53, '9007199254740992']) {
    const obj = {};
    dset(obj, ['items', index, 'name'], 'large');
    assert.ok(Array.isArray(obj.items));
    assert.equal(obj.items[index].name, 'large');
  }
});

test('reuses containers and preserves siblings while replacing primitive intermediates', () => {
  const existing = { keep: 1, branch: false };
  const obj = { existing, other: 2 };
  dset(obj, 'existing.branch.leaf', 4);
  assert.equal(obj.existing, existing);
  assert.deepEqual(obj, { existing: { keep: 1, branch: { leaf: 4 } }, other: 2 });
  const arr = [];
  obj.arr = arr;
  dset(obj, 'arr.0', 'v');
  assert.equal(obj.arr, arr);
});

test('overwrites rather than merges and retains assigned identity and falsy values', () => {
  const replacement = { fresh: 1 };
  const obj = { x: { old: 1 } };
  dset(obj, 'x', replacement);
  assert.equal(obj.x, replacement);
  assert.deepEqual(obj.x, { fresh: 1 });
  for (const [key, value] of Object.entries({ a: null, b: undefined, c: false })) {
    dset(obj, key, value);
    assert.ok(Object.hasOwn(obj, key));
    assert.equal(obj[key], value);
  }
});

test('empty array does nothing and unsafe segments stop traversal', () => {
  const obj = { keep: 1 };
  dset(obj, [], 5);
  assert.deepEqual(obj, { keep: 1 });
  for (const key of ['__proto__', 'constructor', 'prototype']) {
    dset(obj, ['safe', key, 'polluted'], true);
    dset(obj, [key], true);
    assert.equal(Object.hasOwn(obj, key), false);
    assert.equal(Object.hasOwn(obj.safe, key), false);
    assert.equal({}.polluted, undefined);
  }
});
