import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const cases = JSON.parse(await readFile(new URL('./breadth-cases.json', import.meta.url), 'utf8'));

const checks = {
  "obj-str-B-hidden-shadow"(api) {
    const prototype = {hidden: true, inherited: true, skipped: false};
    const input = Object.create(prototype, {
      hidden: {value: true},
      own: {value: 1, enumerable: true},
    });
    assert.equal(api.default(input), 'own inherited');
  },
  "obj-str-B-own-integer-boundaries"(api) {
    const input = {'09': true, '2.5': true, '10': 1, '2': -1, x: 0};
    assert.equal(api.default(input), '2 10 09 2.5');
  },
  "obj-str-B-literal-key-whitespace"(api) {
    assert.equal(api.default({' A ': true, skipped: 0, '\t雪': true}), ' A  \t雪');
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
