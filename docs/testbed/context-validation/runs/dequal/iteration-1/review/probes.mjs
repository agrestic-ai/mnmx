import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const [target, mode, caseFilter] = process.argv.slice(2);
if (!target) throw new Error('Supply a candidate directory or an original directory with --original.');

const goalId = 'dequal-core';
const project = 'dequal';
const rows = [];
const candidateEntry = pathToFileURL(resolve(target, 'index.js')).href;
const { load: loadOriginal } = mode === '--original'
  ? await import('../../../../suites/dequal/evaluator/original-adapter.mjs') : {};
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

check('nested-mixed-unordered', 'maps', ({dequal}) => {
  const left = new Map([
    [Object.freeze({ labels: new Set(['west', 'east']) }), new Set([new Uint8Array([4]), /hello/u])],
    [new Date(100), Object.freeze([NaN, -0])],
  ]);
  const right = new Map([
    [new Date(100), Object.freeze([NaN, 0])],
    [Object.freeze({ labels: new Set(['east', 'west']) }), new Set([/hello/u, new Uint8Array([4])])],
  ]);
  assert.equal(dequal(left, right), true);
  assert.equal(dequal(right, left), true);
  [...right.values()][1].delete([...right.values()][1].values().next().value);
  [...right.values()][1].add(/bye/u);
  assert.equal(dequal(left, right), false);
});
check('uint8array-window', 'binary', ({dequal}) => {
  const left = Uint8Array.from([9, 2, 3, 4]).subarray(1, 3);
  const right = Uint8Array.from([2, 3, 8]).subarray(0, 2);
  assert.equal(dequal(left, right), true);
  assert.equal(dequal(left, right.subarray(0, 1)), false);
  right[1] = 5;
  assert.equal(dequal(left, right), false);
  assert.deepEqual([...left], [2, 3]);
});
check('own-hasownproperty-data', 'objects', ({dequal}) => {
  const left = Object.freeze({ hasOwnProperty: 3, child: Object.freeze({ x: undefined }) });
  const right = Object.freeze({ child: Object.freeze({ x: undefined }), hasOwnProperty: 3 });
  assert.equal(dequal(left, right), true);
  assert.equal(dequal(right, left), true);
});
observe('invalid-dates', 'dates', ({dequal}) => ({
  sameInvalidDate: dequal(new Date(NaN), new Date(NaN)),
  reason: 'The date contract compares timestamps without specifying invalid dates or applying scalar NaN equality to derived timestamps.',
}));

if (rows.length === 0) throw new Error(`Unknown review case ${caseFilter}`);
console.log(JSON.stringify(rows, null, 2));
