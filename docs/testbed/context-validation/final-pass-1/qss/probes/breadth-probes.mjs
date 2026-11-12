import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const cases = JSON.parse(await readFile(new URL('./breadth-cases.json', import.meta.url), 'utf8'));

const checks = {
  "qss-B-encoded-scalar-coercion"(api) {
    assert.deepEqual(api.decode('bool=%74rue&upper=True&neg=%2D2.5&exp=1e2&inf=Infinity'), {
      bool: true, upper: 'True', neg: -2.5, exp: 100, inf: 'Infinity',
    });
  },
  "qss-B-mixed-order"(api) {
    assert.equal(api.encode({x: ['a b', '雪'], 8: false, 2: 0, empty: [], skip: undefined}, '#'), '#2=0&8=false&x=a%20b&x=%E9%9B%AA');
  },
  "qss-B-roundtrip-simple-keys"(api) {
    const query = api.encode({a: ['a=b', true, 'a&b', 'a+b'], b: ''});
    assert.deepEqual(api.decode(query), {a: ['a=b', true, 'a&b', 'a+b'], b: ''});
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
