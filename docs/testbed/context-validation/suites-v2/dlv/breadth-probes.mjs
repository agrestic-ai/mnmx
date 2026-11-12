import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const cases = JSON.parse(await readFile(new URL('./breadth-cases.json', import.meta.url), 'utf8'));

const checks = {
  "dlv-B-empty-string-property"(api) {
    assert.equal(api.default({text: ''}, 'text.length', 'fallback'), 0);
    assert.equal(api.default('', ['length'], 'fallback'), 0);
  },
  "dlv-B-default-identity"(api) {
    const fallback = Object.freeze({reason: 'missing'});
    assert.equal(api.default({items: []}, ['items', 1, 'label'], fallback), fallback);
    assert.equal(api.default({items: [undefined]}, ['items', 0], fallback), fallback);
  },
  "dlv-B-empty-path-falsy-root"(api) {
    for (const root of [false, 0, '', null]) {
      assert.equal(api.default(root, [], 'fallback'), root);
    }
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
