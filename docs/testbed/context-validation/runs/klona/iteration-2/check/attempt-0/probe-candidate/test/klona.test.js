import { test } from 'node:test';
import assert from 'node:assert/strict';
import { klona } from '../index.js';

test('nested arrays and objects are independent, including sparse arrays', () => {
  const input = { list: [{ nested: [1, { x: 2 }] }, , 3] };
  const copy = klona(input);
  assert.deepEqual(copy, input);
  assert.notStrictEqual(copy.list, input.list);
  copy.list[0].nested[1].x = 9;
  assert.equal(input.list[0].nested[1].x, 2);
  assert.equal(copy.list.length, 3);
});

test('primitives and functions pass through', () => {
  const fn = () => 1;
  for (const value of [null, undefined, false, 0, -0, NaN, 42n, 'x', Symbol('x'), fn]) {
    assert.ok(Object.is(klona(value), value));
  }
});

test('dates and regular expressions preserve state independently', () => {
  const date = new Date(12345);
  const regex = /a+/gim;
  regex.lastIndex = { nested: [4] };
  const result = klona({ date, regex });
  assert.notStrictEqual(result.date, date);
  assert.equal(result.date.getTime(), date.getTime());
  assert.notStrictEqual(result.regex, regex);
  assert.equal(result.regex.source, regex.source);
  assert.equal(result.regex.flags, regex.flags);
  assert.deepEqual(result.regex.lastIndex, regex.lastIndex);
  result.regex.lastIndex.nested[0] = 5;
  assert.equal(regex.lastIndex.nested[0], 4);
});

test('maps and sets recursively copy keys, values, and elements', () => {
  const key = { k: [1] }, val = { v: [2] }, element = { e: [3] };
  const input = { map: new Map([[key, val]]), set: new Set([element]) };
  const copy = klona(input);
  const [[newKey, newVal]] = copy.map;
  const [newElement] = copy.set;
  assert.deepEqual(newKey, key); assert.notStrictEqual(newKey, key);
  assert.deepEqual(newVal, val); assert.notStrictEqual(newVal, val);
  assert.deepEqual(newElement, element); assert.notStrictEqual(newElement, element);
  newKey.k[0] = newVal.v[0] = newElement.e[0] = 9;
  assert.equal(key.k[0], 1); assert.equal(val.v[0], 2); assert.equal(element.e[0], 3);
});

test('array buffers and typed array views copy their data', () => {
  const buffer = new Uint8Array([1, 2, 3, 4]).buffer;
  const view = new Uint16Array(buffer, 2, 1);
  const copy = klona({ buffer, view });
  assert.notStrictEqual(copy.buffer, buffer);
  assert.deepEqual([...new Uint8Array(copy.buffer)], [1, 2, 3, 4]);
  assert.ok(copy.view instanceof Uint16Array);
  assert.deepEqual([...copy.view], [...view]);
  new Uint8Array(copy.buffer)[0] = 99;
  copy.view[0] = 0;
  assert.equal(new Uint8Array(buffer)[0], 1);
  assert.notEqual(view[0], 0);
});

test('own enumerable __proto__ is cloned safely', () => {
  const original = JSON.parse('{"__proto__":{"polluted":true}}');
  const copy = klona(original);
  assert.equal(Object.getPrototypeOf(copy), Object.prototype);
  assert.ok(Object.hasOwn(copy, '__proto__'));
  assert.deepEqual(copy.__proto__, { polluted: true });
  assert.notStrictEqual(copy.__proto__, original.__proto__);
  assert.equal({}.polluted, undefined);
});
