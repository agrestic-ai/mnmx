import test from 'node:test';
import assert from 'node:assert/strict';
import clsx, { clsx as namedClsx } from '../index.js';

test('default and named exports reference the same function', () => {
  assert.equal(clsx, namedClsx);
});

test('joins retained strings in argument order', () => {
  assert.equal(clsx('alpha', 'beta'), 'alpha beta');
});

test('drops falsy inputs, booleans, and functions', () => {
  assert.equal(clsx('', false, null, undefined, 0, NaN, true, () => 'x'), '');
});

test('retains nonzero numbers as strings', () => {
  assert.equal(clsx(2, -3), '2 -3');
});

test('recursively flattens mixed nested arrays without reordering', () => {
  assert.equal(clsx(['a', [false, ['b', 0]], 'c']), 'a b c');
});

test('includes truthy enumerable string object keys in key order', () => {
  const value = { a: true, b: 0, c: 'yes' };
  assert.equal(clsx(value), 'a c');
});

test('empty argument lists and containers produce an empty string', () => {
  assert.equal(clsx(), '');
  assert.equal(clsx([], {}, null, false), '');
});

test('preserves duplicates', () => {
  assert.equal(clsx('a', ['a'], { a: true }), 'a a a');
});

test('preserves embedded and edge whitespace in string terms', () => {
  assert.equal(clsx(' a ', ' b '), ' a   b ');
});

test('does not mutate nested input data', () => {
  const input = ['a', [2, { c: true, d: false }]];
  const before = structuredClone(input);
  assert.equal(clsx(input), 'a 2 c');
  assert.deepEqual(input, before);
});
