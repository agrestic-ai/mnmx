import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const [target, mode, caseFilter] = process.argv.slice(2);
if (!target) throw new Error('Supply a candidate directory or an original directory with --original.');

const goalId = 'dset-core';
const project = 'dset';
const rows = [];
const candidateEntry = pathToFileURL(resolve(target, 'index.js')).href;
const { load: loadOriginal } = mode === '--original'
  ? await import('../../../../suites/dset/evaluator/original-adapter.mjs') : {};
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

check('canonical-integer-beyond-safe-range', 'arrays', ({dset}) => {
  const numeric = {};
  const dotted = {};
  const key = 2 ** 53;
  dset(numeric, ['values', key], 'number');
  dset(dotted, 'values.9007199254740992', 'string');
  assert.deepEqual([Array.isArray(numeric.values), Array.isArray(dotted.values)], [true, true]);
  assert.equal(numeric.values[key], 'number');
  assert.equal(dotted.values[key], 'string');
});
check('ordinary-name-reuse', 'preserve', ({dset}) => {
  const branch = { saved: false };
  const root = { toString: branch };
  dset(root, 'toString.fresh.2', 9);
  dset(root, ['toString', 'fresh', 0], 8);
  assert.equal(root.toString, branch);
  assert.equal(branch.saved, false);
  assert.equal(Array.isArray(branch.fresh), true);
  assert.deepEqual(Object.keys(branch.fresh), ['0', '2']);
  assert.equal(branch.fresh[2], 9);
});
check('array-root-repeated-writes', 'array-path', ({dset}) => {
  const root = ['retained'];
  const value = { stable: true };
  assert.equal(dset(root, [3, 'item'], value), undefined);
  assert.equal(dset(root, [3, 'status'], undefined), undefined);
  assert.equal(root.length, 4);
  assert.equal(root[0], 'retained');
  assert.equal(Object.hasOwn(root, 1), false);
  assert.equal(root[3].item, value);
  assert.equal(Object.hasOwn(root[3], 'status'), true);
});

if (rows.length === 0) throw new Error(`Unknown review case ${caseFilter}`);
console.log(JSON.stringify(rows, null, 2));
