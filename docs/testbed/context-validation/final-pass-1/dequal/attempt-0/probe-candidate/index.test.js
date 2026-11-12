import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dequal } from './index.js';

test('scalars and function identity', () => {
  for (const [a, b, expected] of [[NaN, NaN, true], [0, -0, true], [1, '1', false], [null, undefined, false], [true, false, false], [2n, 2n, true]]) assert.equal(dequal(a, b), expected);
  const f = () => {};
  assert.equal(dequal(f, f), true);
  assert.equal(dequal(f, () => {}), false);
});

test('objects distinguish own keys and compare nested values independent of order', () => {
  assert.equal(dequal({ a: [1, { x: 2 }], b: undefined }, { b: undefined, a: [1, { x: 2 }] }), true);
  assert.equal(dequal({ a: undefined }, {}), false);
  assert.equal(dequal({ a: undefined }, { b: undefined }), false);
  assert.equal(dequal([1, 2], [2, 1]), false);
  assert.equal(dequal([1], [1, 2]), false);
  assert.equal(dequal([], {}), false);
});

test('dates and regular expressions use their values', () => {
  assert.equal(dequal(new Date(100), new Date(100)), true);
  assert.equal(dequal(new Date(100), new Date(101)), false);
  assert.equal(dequal(/abc/gi, /abc/gi), true);
  assert.equal(dequal(/abc/g, /abc/i), false);
  assert.equal(dequal(/abc/g, /abd/g), false);
});

test('sets and maps compare nested content without order or mutation', () => {
  const a = new Set([{ n: [1] }, 'x']);
  const b = new Set(['x', { n: [1] }]);
  assert.equal(dequal(a, b), true);
  assert.equal(dequal(a, new Set(['x', { n: [2] }])), false);
  const m = new Map([[{ id: 1 }, new Set([2, 3])], ['x', 5]]);
  const n = new Map([['x', 5], [{ id: 1 }, new Set([3, 2])]]);
  assert.equal(dequal(m, n), true);
  assert.equal(dequal(m, new Map([['x', 5], [{ id: 1 }, new Set([3, 4])]])), false);
  assert.equal(a.size, 2);
  assert.equal(b.size, 2);
  assert.equal(m.size, 2);
  assert.equal(n.size, 2);
  assert.equal(dequal(new Set([1]), new Map([[1, 1]])), false);
});

test('binary values compare bytes and preserve type boundaries', () => {
  const a = Uint8Array.from([1, 2]);
  const b = Uint8Array.from([1, 2]);
  const c = Uint8Array.from([1, 3]);
  for (const wrap of [x => x, x => x.buffer, x => new DataView(x.buffer)]) {
    assert.equal(dequal(wrap(a), wrap(b)), true);
    assert.equal(dequal(wrap(a), wrap(c)), false);
    assert.equal(dequal(wrap(a), wrap(new Uint8Array([1]))), false);
  }
  assert.equal(dequal(a, a.buffer), false);
  assert.equal(dequal(a, new DataView(a.buffer)), false);
  assert.deepEqual([...a], [1, 2]);
});
