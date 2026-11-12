import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const [target, mode, caseFilter] = process.argv.slice(2);
if (!target) throw new Error('Supply a candidate directory or an original directory with --original.');

const goalId = 'clsx-core';
const project = 'clsx';
const rows = [];
const candidateEntry = pathToFileURL(resolve(target, 'index.js')).href;
const { load: loadOriginal } = mode === '--original'
  ? await import('../../../../suites/clsx/evaluator/original-adapter.mjs') : {};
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

check('empty-key', 'objects', ({default: clsx}) => {
  assert.deepEqual([
    clsx({'': true, next: true}, 'end'),
    clsx('start', {'': true, next: true}),
    clsx('start', {'': true}, 'end'),
  ], [' next end', 'start  next', 'start  end']);
});
check('truthiness-not-traversal', 'nested', ({default: clsx}) => {
  const options = Object.freeze({ active: ['nested'], enabled: { hidden: true }, silent: 0 });
  assert.equal(clsx('start', [options, ['start', { enabled: true }]], 'end'), 'start active enabled start enabled end');
});
observe('inherited-enumerables', 'objects', ({default: clsx}) => {
  const options = Object.create({ inherited: true });
  options.own = true;
  return { emitted: clsx(options), reason: 'The bundle never says whether ordinary inherited keys are included.' };
});

if (rows.length === 0) throw new Error(`Unknown review case ${caseFilter}`);
console.log(JSON.stringify(rows, null, 2));
