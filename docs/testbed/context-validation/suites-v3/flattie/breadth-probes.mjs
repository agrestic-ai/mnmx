import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const cases = JSON.parse(await readFile(new URL('./breadth-cases.json', import.meta.url), 'utf8'));

const checks = {
  "flattie-B-root-function"(api) {
    const root = Object.assign(() => true, {value: 3});
    assert.deepEqual(api.flattie(root), {});
  },
  "flattie-B-frozen-mixed-depth"(api) {
    const nested = Object.freeze([Object.freeze({value: -0}), null]);
    const input = Object.freeze({nested});
    const output = api.flattie(input, '→', true);
    assert.deepEqual(output, {'nested→0→value': -0, 'nested→1': null});
    output['nested→0→value'] = 5;
    assert.deepEqual(api.flattie(input, '→', true), {'nested→0→value': -0, 'nested→1': null});
  },
  "flattie-B-empty-containers-kept-nullish"(api) {
    assert.deepEqual(api.flattie({a: [[], {}, undefined], b: {}}, '.', true), {'a.2': undefined});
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
