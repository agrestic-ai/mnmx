import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const cases = JSON.parse(await readFile(new URL('./breadth-cases.json', import.meta.url), 'utf8'));

const checks = {
  "mri-B-long-coercion"(api) {
    assert.deepEqual(api.default(['001', '--height=-2.5', '--scale', '1e2', '--label=a=b', '--', '-4']), {
      _: ['001', '-4'], height: -2.5, scale: 100, label: 'a=b',
    });
  },
  "mri-B-declared-short-group"(api) {
    assert.deepEqual(api.default(['-abn=007'], {boolean: ['a', 'b'], string: ['n']}), {
      _: [], a: true, b: true, n: '007',
    });
  },
  "mri-B-boolean-alias-type"(api) {
    assert.deepEqual(api.default(['-v', 'false'], {alias: {verbose: 'v'}, boolean: 'verbose'}), {
      _: [], v: false, verbose: false,
    });
  },
  "mri-B-unknown-negated"(api) {
    const calls = [];
    const sentinel = Object.freeze({unknown: true});
    const result = api.default(['--known=1', '--no-lost', '--later'], {
      alias: {known: 'k'},
      unknown: flag => { calls.push(flag); return sentinel; },
    });
    assert.equal(result, sentinel);
    assert.deepEqual(calls, ['--no-lost']);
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
