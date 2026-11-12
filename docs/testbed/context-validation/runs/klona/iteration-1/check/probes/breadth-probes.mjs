import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const cases = JSON.parse(await readFile(new URL('./breadth-cases.json', import.meta.url), 'utf8'));

const checks = {
  "klona-B-typed-families"(api) {
    const inputs = [
      [new Int8Array([-2, 3]), 4],
      [new Float64Array([-0, NaN, Infinity]), 4],
      [new BigInt64Array([-4n, 5n]), 4n],
    ];
    for (const [input, changed] of inputs) {
      const before = input[0];
      const copy = api.klona(input);
      assert.equal(copy.constructor, input.constructor);
      assert.deepEqual(copy, input);
      copy[0] = changed;
      assert.equal(input[0], before);
    }
  },
  "klona-B-array-buffer-mutation"(api) {
    const original = Uint8Array.of(0, 255, 128);
    const copy = new Uint8Array(api.klona(original.buffer));
    assert.deepEqual(copy, original);
    copy[1] = 2;
    assert.deepEqual([...original], [0, 255, 128]);
  },
  "klona-B-frozen-object-function"(api) {
    const callback = () => 'hello';
    const input = Object.freeze({items: Object.freeze([callback, Object.freeze({n: 3n})])});
    const copy = api.klona(input);
    assert.equal(copy.items[0], callback);
    assert.equal(copy.items[1].n, 3n);
    copy.items[1].n = 4n;
    assert.equal(input.items[1].n, 3n);
  },
  "klona-B-sparse-array-values"(api) {
    const input = new Array(5);
    input[2] = {value: 1};
    const copy = api.klona(input);
    assert.ok(Array.isArray(copy));
    assert.equal(copy.length, 5);
    assert.equal(copy[0], undefined);
    assert.equal(copy[4], undefined);
    assert.deepEqual(copy[2], {value: 1});
    assert.notEqual(copy[2], input[2]);
  },
};

const [candidate, mode] = process.argv.slice(2);
let api;
let loadError;
try {
  if (mode === '--original') {
    const {load} = await import('./evaluator/original-adapter.mjs');
    api = await load(candidate);
  } else {
    const entry = mode === '--entry' ? candidate : resolve(candidate, 'index.js');
    api = await import(pathToFileURL(entry).href);
  }
} catch (error) {
  loadError = error;
}

const rows = cases.map(({id, goalId, entryId, scenario}) => {
  if (loadError) return {id, goalId, entryId, status: 'unsupported', detail: loadError.message};
  try {
    checks[id](api);
    return {id, goalId, entryId, status: 'pass', detail: scenario};
  } catch (error) {
    return {id, goalId, entryId, status: 'fail', detail: error.stack};
  }
});
console.log(JSON.stringify(rows, null, 2));
