import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parse,stringify} from './index.mjs';
test('DEL in keys round trips at every object depth', () => {
  const input = {'a\x7fb': 1, nested: {'\x7f': 'a\x7fb'}};
  const text = stringify(input);
  assert.ok(!text.includes('\x7f'));
  assert.deepEqual(parse(text), input);
  assert.equal(stringify(parse(text)), text);
});
