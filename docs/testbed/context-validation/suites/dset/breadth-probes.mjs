import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const cases = JSON.parse(await readFile(new URL('./breadth-cases.json', import.meta.url), 'utf8'));

const checks = {
  "dset-B-replace-null"(api) {
    const target = {branch: null, list: null, sibling: 7};
    api.dset(target, 'branch.leaf', 1);
    api.dset(target, ['list', 0, 'value'], false);
    assert.deepEqual(target, {branch: {leaf: 1}, list: [{value: false}], sibling: 7});
  },
  "dset-B-reuse-mismatched-container"(api) {
    const object = {};
    const array = [];
    const target = {object, array};
    api.dset(target, ['object', 2], 'two');
    api.dset(target, ['array', 'label'], 'name');
    assert.equal(target.object, object);
    assert.equal(target.array, array);
    assert.deepEqual(object, {2: 'two'});
    assert.equal(array.label, 'name');
    assert.equal(array.length, 0);
  },
  "dset-B-literal-keys-and-holes"(api) {
    const target = {};
    api.dset(target, ['a.b', 2, 'c.d'], 9);
    const array = target['a.b'];
    assert.ok(Array.isArray(array));
    assert.equal(array.length, 3);
    assert.equal(Object.hasOwn(array, 0), false);
    assert.deepEqual(array[2], {'c.d': 9});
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
