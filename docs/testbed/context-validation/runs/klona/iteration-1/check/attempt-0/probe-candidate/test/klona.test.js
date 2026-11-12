import test from 'node:test';
import assert from 'node:assert/strict';
import { klona } from '../index.js';

test('clones mixed nested objects and arrays independently', () => {
  const original = { list: [{ n: 1 }, [2, { x: 3 }]], empty: [], obj: {} };
  const copy = klona(original);
  assert.deepEqual(copy, original);
  assert.notStrictEqual(copy, original);
  assert.notStrictEqual(copy.list, original.list);
  assert.notStrictEqual(copy.list[1][1], original.list[1][1]);
  copy.list[0].n = 8;
  assert.equal(original.list[0].n, 1);
  const sparse = new Array(4); sparse[2] = { a: 1 };
  const clonedSparse = klona(sparse);
  assert.equal(clonedSparse.length, 4);
  assert.deepEqual(clonedSparse[2], { a: 1 });
  assert.notStrictEqual(clonedSparse[2], sparse[2]);
});

test('returns primitives and functions unchanged', () => {
  const fn = () => 1;
  for (const value of [null, undefined, true, 0, -0, NaN, Infinity, 3n, 'hi', Symbol('x'), fn]) {
    assert.ok(Object.is(klona(value), value));
  }
  assert.strictEqual(klona({ fn }).fn, fn);
});

test('copies dates and regexps including mutable state', () => {
  const date = new Date(12345678); const re = /a+b/giy; re.lastIndex = 4;
  const copy = klona({ date, re });
  assert.notStrictEqual(copy.date, date); assert.equal(+copy.date, +date);
  assert.notStrictEqual(copy.re, re); assert.equal(copy.re.source, re.source);
  assert.equal(copy.re.flags, re.flags); assert.equal(copy.re.lastIndex, 4);
  copy.date.setTime(1); copy.re.lastIndex = 0;
  assert.equal(+date, 12345678); assert.equal(re.lastIndex, 4);
});

test('deep clones map keys and values and set elements', () => {
  const key = { k: [1] }, value = { s: new Set([{ x: 2 }]) };
  const original = new Map([[key, value]]); const copy = klona(original);
  const [[k, v]] = copy;
  assert.notStrictEqual(copy, original); assert.deepEqual(k, key); assert.notStrictEqual(k, key);
  assert.notStrictEqual(k.k, key.k); assert.notStrictEqual(v, value);
  const element = [...v.s][0], oldElement = [...value.s][0];
  assert.deepEqual(element, oldElement); assert.notStrictEqual(element, oldElement);
  element.x = 5; assert.equal(oldElement.x, 2);
});

test('copies ArrayBuffer and offset typed arrays independently', () => {
  const buffer = new ArrayBuffer(16); const bytes = new Uint8Array(buffer); bytes.set([4, 5, 6], 4);
  const clonedBuffer = klona(buffer);
  assert.notStrictEqual(clonedBuffer, buffer); assert.deepEqual([...new Uint8Array(clonedBuffer)], [...bytes]);
  new Uint8Array(clonedBuffer)[4] = 100; assert.equal(bytes[4], 4);
  for (const view of [new Uint8Array(buffer, 4, 3), new Uint16Array([500, 600]), new BigInt64Array([5n, -7n])]) {
    const copy = klona(view);
    assert.ok(copy instanceof view.constructor); assert.deepEqual([...copy], [...view]);
    assert.notStrictEqual(copy.buffer, view.buffer);
    copy[0] = typeof copy[0] === 'bigint' ? 0n : 0;
    assert.notEqual(copy[0], view[0]);
  }
});

test('treats own enumerable __proto__ as data without pollution', () => {
  const obj = JSON.parse('{"__proto__":{"polluted":true},"nested":{"x":1}}');
  const copy = klona(obj);
  assert.strictEqual(Object.getPrototypeOf(copy), Object.prototype);
  assert.equal(Object.hasOwn(copy, '__proto__'), true);
  assert.deepEqual(copy.__proto__, { polluted: true });
  assert.notStrictEqual(copy.__proto__, obj.__proto__);
  assert.equal({}.polluted, undefined);
});
