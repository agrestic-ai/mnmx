import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const cases = JSON.parse(await readFile(new URL('./breadth-cases.json', import.meta.url), 'utf8'));

const checks = {
  "clsx-B-frozen-sparse"(api) {
    const input = Object.freeze(['雪', , Object.freeze([false, Object.freeze({bold: 1, hidden: 0})])]);
    assert.equal(api.clsx(input, '雪'), '雪 bold 雪');
    assert.equal(Object.hasOwn(input, 1), false);
  },
  "clsx-B-literal-whitespace"(api) {
    assert.equal(api.clsx(' ', {' café ': true}, '\t'), '   café  \t');
  },
  "clsx-B-truthy-values"(api) {
    const callback = () => false;
    assert.equal(api.clsx(callback, true, {callback, enabled: true, omitted: false}, -0.25), 'callback enabled -0.25');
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
