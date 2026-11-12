import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const [target, mode, caseFilter] = process.argv.slice(2);
if (!target) throw new Error('Supply a candidate directory or an original directory with --original.');

const goalId = 'klona-core';
const project = 'klona';
const rows = [];
const candidateEntry = pathToFileURL(resolve(target, 'index.js')).href;
const { load: loadOriginal } = mode === '--original'
  ? await import('../../../../suites/klona/evaluator/original-adapter.mjs') : {};
const api = mode === '--original' ? await loadOriginal(target) : await import(candidateEntry);

function record(name, entryId, evaluate, status) {
  const id = `${project}-R-${name}`;
  if (caseFilter && caseFilter !== id) return;
  try {
    const result = evaluate(api);
    rows.push({ id, goalId, entryId, status, detail: result ?? 'Executed supplemental assertion(s).' });
  } catch (error) {
    rows.push({ id, goalId, entryId, status: 'fail', detail: error.stack });
  }
}

function check(name, entryId, evaluate) {
  record(name, entryId, evaluate, 'pass');
}

function observe(name, entryId, evaluate) {
  record(name, entryId, evaluate, 'ambiguous');
}

check('safe-proto-in-array', 'proto-key', ({klona}) => {
  const value = [{ count: 1 }];
  Object.defineProperty(value, '__proto__', { value: { flag: 2 }, enumerable: true });
  const copy = klona(value);
  assert.equal(Object.getPrototypeOf(copy), Array.prototype);
  assert.equal(Object.hasOwn(copy, '__proto__'), true);
  assert.deepEqual(copy.__proto__, { flag: 2 });
  assert.notEqual(copy.__proto__, value.__proto__);
  copy.__proto__.flag = 3;
  assert.equal(value.__proto__.flag, 2);
});
check('signed-zero-nan-typed-view', 'typed-array', ({klona}) => {
  const input = new Float64Array([1, -0, NaN, 6]).subarray(1, 3);
  const output = klona(input);
  assert.ok(output instanceof Float64Array);
  assert.deepEqual([...output], [-0, NaN]);
  assert.notEqual(input.buffer, output.buffer);
  input[0] = 9;
  output[1] = 4;
  assert.deepEqual([...input], [9, NaN]);
  assert.deepEqual([...output], [-0, 4]);
});
observe('non-index-array-properties', 'nested', ({klona}) => {
  const value = [1];
  value.metadata = { flag: 3 };
  const copy = klona(value);
  return {
    ownMetadata: Object.hasOwn(copy, 'metadata'),
    independentMetadata: copy.metadata !== undefined && copy.metadata !== value.metadata,
    reason: 'Sparse-array clarification names indexed values. General support for other array properties is unspecified apart from the explicit __proto__ key.',
  };
});
check('object-valued-regexp-lastindex', 'regexp', ({klona}) => {
  const value = /word/g;
  value.lastIndex = { position: 3 };
  const copy = klona(value);
  assert.deepEqual(copy.lastIndex, { position: 3 });
  copy.lastIndex.position = 6;
  assert.equal(value.lastIndex.position, 3);
});

if (rows.length === 0) throw new Error(`Unknown review case ${caseFilter}`);
console.log(JSON.stringify(rows, null, 2));
