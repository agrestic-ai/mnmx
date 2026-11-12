import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const [target, mode, caseFilter] = process.argv.slice(2);
if (!target) throw new Error('Supply a candidate directory or an original directory with --original.');

const goalId = 'mitt-core';
const project = 'mitt';
const rows = [];
const candidateEntry = pathToFileURL(resolve(target, 'index.js')).href;
const { load: loadOriginal } = mode === '--original'
  ? await import('../../../../suites/mitt/evaluator/original-adapter.mjs') : {};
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

check('externally-mutated-live-list', 'snapshot', ({default: mitt}) => {
  const map = new Map();
  const seen = [];
  const added = () => seen.push('added');
  const prior = () => seen.push('prior');
  function first() {
    seen.push('first');
    const live = map.get('update');
    if (live[1] === prior) live.splice(1, 1, added);
  }
  map.set('update', [first, prior]);
  const { emit } = mitt(map);
  emit('update');
  emit('update');
  assert.deepEqual(seen, ['first', 'prior', 'first', 'added']);
});
check('same-description-symbols', 'symbols', ({default: mitt}) => {
  const { on, off, emit } = mitt();
  const first = Symbol('update');
  const second = Symbol('update');
  const seen = [];
  const listener = (payload) => seen.push(payload);
  on(first, listener);
  on(second, listener);
  off(first, listener);
  emit(first, 'first');
  emit(second, 'second');
  assert.deepEqual(seen, ['second']);
});
check('exception-recovery', 'throw', ({default: mitt}) => {
  const seen = [];
  const { on, off, emit } = mitt();
  const failure = new Error('first dispatch');
  const fail = () => { throw failure; };
  on('update', fail);
  on('update', () => seen.push('typed'));
  on('*', (type) => seen.push(type));
  assert.throws(() => emit('update'), (error) => error === failure);
  assert.deepEqual(seen, []);
  off('update', fail);
  emit('update');
  assert.deepEqual(seen, ['typed', 'update']);
});

if (rows.length === 0) throw new Error(`Unknown review case ${caseFilter}`);
console.log(JSON.stringify(rows, null, 2));
