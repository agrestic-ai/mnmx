import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const [target, mode, caseFilter] = process.argv.slice(2);
if (!target) throw new Error('Supply a candidate directory or an original directory with --original.');

const goalId = 'flattie-core';
const project = 'flattie';
const rows = [];
const candidateEntry = pathToFileURL(resolve(target, 'index.js')).href;
const { load: loadOriginal } = mode === '--original'
  ? await import('../../../../suites/flattie/evaluator/original-adapter.mjs') : {};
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

check('literal-own-proto-leaf', 'nested', ({flattie}) => {
  const input = Object.freeze({ ['__proto__']: 23, constructor: false });
  const out = flattie(input);
  assert.equal(Object.hasOwn(out, '__proto__'), true);
  assert.equal(out.__proto__, 23);
  assert.equal(out.constructor, false);
});
check('literal-own-proto-nullish', 'keep-nullish', ({flattie}) => {
  const out = flattie({ ['__proto__']: null }, '.', true);
  const hasOwnKey = Object.hasOwn(out, '__proto__');
  const hasNullPrototype = Object.getPrototypeOf(out) === null;
  assert.equal(hasOwnKey, true, `expected an own data key, actual own key: ${hasOwnKey}, null prototype: ${hasNullPrototype}`);
  assert.equal(out.__proto__, null);
});
check('holes-only-and-signed-zero', 'holes', ({flattie}) => {
  const input = Object.freeze({ group: Object.freeze([Object.freeze(Array(2)), -0]) });
  assert.deepEqual(flattie(input, '::'), { 'group::1': -0 });
  assert.deepEqual(flattie(input, '::', true), {
    'group::0::0': undefined, 'group::0::1': undefined, 'group::1': -0,
  });
});
check('empty-prefix-mixed-path', 'nested', ({flattie}) => {
  const fn = () => {};
  const input = Object.freeze({ '': Object.freeze({ '': [Object.freeze({ '': fn })] }) });
  assert.deepEqual(flattie(input, '::'), { '0::': fn });
});

if (rows.length === 0) throw new Error(`Unknown review case ${caseFilter}`);
console.log(JSON.stringify(rows, null, 2));
