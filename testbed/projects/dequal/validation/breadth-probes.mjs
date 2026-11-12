import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const cases = JSON.parse(await readFile(new URL('./breadth-cases.json', import.meta.url), 'utf8'));

const checks = {
  "dequal-B-map-missing-undefined"(api) {
    const left = new Map([[0, undefined]]);
    const right = new Map([[false, undefined]]);
    assert.equal(api.dequal(left, right), false);
    assert.equal(api.dequal(right, left), false);
    assert.equal(api.dequal(left, new Map([[0, undefined]])), true);
  },
  "dequal-B-plain-constructor-key"(api) {
    const make = () => ({constructor: {label: 'data'}, nested: [1]});
    assert.equal(api.dequal(make(), make()), true);
    assert.equal(api.dequal(make(), {constructor: {label: 'other'}, nested: [1]}), false);
  },
  "dequal-B-binary-differences"(api) {
    const bytes = (...values) => Uint8Array.from(values).buffer;
    assert.equal(api.dequal(new DataView(bytes(255, 2)), new DataView(bytes(255, 3))), false);
    assert.equal(api.dequal(new DataView(bytes(255, 2)), new DataView(bytes(255))), false);
    assert.equal(api.dequal(bytes(255, 2), bytes(255, 2)), true);
    assert.equal(api.dequal(bytes(255, 2), bytes(255)), false);
  },
  "dequal-B-deep-set-differences"(api) {
    const left = new Set([{items: [1]}, NaN]);
    assert.equal(api.dequal(left, new Set([NaN, {items: [1]}])), true);
    assert.equal(api.dequal(left, new Set([NaN, {items: [2]}])), false);
    assert.equal(api.dequal(left, new Set([{items: [1]}])), false);
  },
  "dequal-B-regex-source-and-state"(api) {
    const left = /letters/g;
    const right = /letters/g;
    left.lastIndex = 2;
    right.lastIndex = 7;
    assert.equal(api.dequal(left, right), true);
    assert.equal(api.dequal(left, /digits/g), false);
    assert.equal(left.lastIndex, 2);
    assert.equal(right.lastIndex, 7);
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
