import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const [target, mode, caseFilter] = process.argv.slice(2);
if (!target) throw new Error('Supply a candidate directory or an original directory with --original.');

const goalId = 'dlv-core';
const project = 'dlv';
const rows = [];
const candidateEntry = pathToFileURL(resolve(target, 'index.js')).href;
const { load: loadOriginal } = mode === '--original'
  ? await import('../../../../suites/dlv/evaluator/original-adapter.mjs') : {};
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

check('undefined-root-empty-path', 'empty-path', ({default: dlv}) => {
  const fallback = Object.freeze({ marker: true });
  assert.equal(dlv(undefined, Object.freeze([]), fallback), undefined);
});
check('primitive-intermediates', 'null-root', ({default: dlv}) => {
  const fallback = Object.freeze({ fallback: true });
  const input = Object.freeze({ zero: 0, off: false });
  assert.equal(dlv(input, 'zero.valueOf', fallback), Number.prototype.valueOf);
  assert.equal(dlv(input, ['off', 'valueOf'], fallback), Boolean.prototype.valueOf);
  assert.equal(dlv(false, ['valueOf'], fallback), Boolean.prototype.valueOf);
});
check('sparse-array-paths', 'undefined', ({default: dlv}) => {
  const fallback = Object.freeze({ fallback: true });
  const items = Object.freeze([, undefined, null, 0]);
  const input = Object.freeze({ items });
  assert.equal(dlv(input, 'items.0', fallback), fallback);
  assert.equal(dlv(input, ['items', 1], fallback), fallback);
  assert.equal(dlv(input, ['items', 2], fallback), null);
  assert.equal(dlv(input, ['items', 3], fallback), 0);
  assert.equal(dlv(input, 'items.length', fallback), 4);
});
check('undefined-path-nullish-root', 'invalid-path', ({default: dlv}) => {
  assert.throws(() => dlv(undefined, undefined, 7), TypeError);
  assert.throws(() => dlv(null, undefined, 7), TypeError);
});

if (rows.length === 0) throw new Error(`Unknown review case ${caseFilter}`);
console.log(JSON.stringify(rows, null, 2));
