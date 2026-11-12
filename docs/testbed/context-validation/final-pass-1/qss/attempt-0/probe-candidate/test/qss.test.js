import test from 'node:test';
import assert from 'node:assert/strict';
import { encode, decode } from '../index.js';

test('encodes flat scalar values in property order and coerces with String', () => {
  assert.equal(encode({ name: 'Ada', age: 37, active: true, missing: undefined, nil: null }),
    'name=Ada&age=37&active=true&nil=null');
});

test('URI encodes keys and values, including spaces, separators, and Unicode', () => {
  assert.equal(encode({ 'a b&': 'x & 雪' }), 'a%20b%26=x%20%26%20%E9%9B%AA');
});

test('arrays emit repeated pairs and empty arrays emit none', () => {
  assert.equal(encode({ tag: ['one', 'two'], empty: [], flag: [false, null] }),
    'tag=one&tag=two&flag=false&flag=null');
});

test('prefix is literal, including for an empty parameter object', () => {
  assert.equal(encode({ a: 1 }, '?'), '?a=1');
  assert.equal(encode({}, 'literal'), 'literal');
});

test('decodes typed values and leaves nonnumeric text and plus signs as text', () => {
  assert.deepEqual(decode('yes=true&no=false&zero=0&decimal=-2.5&exp=1e3&text=a+b&hex=0x10'),
    { yes: true, no: false, zero: 0, decimal: -2.5, exp: 1000, text: 'a+b', hex: '0x10' });
});

test('repeated keys accumulate values in encounter order', () => {
  assert.deepEqual(decode('v=1&v=two&v=false'), { v: [1, 'two', false] });
});

test('bare keys and empty assignments are empty strings; empty query is empty object', () => {
  assert.deepEqual(decode(''), {});
  assert.deepEqual(decode('bare&assigned=&zero=0'), { bare: '', assigned: '', zero: 0 });
});

test('decodes percent escapes in values but keeps keys literal', () => {
  assert.deepEqual(decode('a%20b=hello%20%E9%9B%AA'), { 'a%20b': 'hello 雪' });
});

test('malformed percent escapes throw URIError', () => {
  assert.throws(() => decode('x=%E0%A4%A'), URIError);
});
