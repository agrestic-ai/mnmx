import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const [target, mode, caseFilter] = process.argv.slice(2);
if (!target) throw new Error('Supply a candidate directory or an original directory with --original.');

const goalId = 'mri-parse';
const project = 'mri';
const rows = [];
const candidateEntry = pathToFileURL(resolve(target, 'index.js')).href;
async function loadOriginal(directory) {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(resolve(directory, 'src/index.js'));
  return import(`data:text/javascript;base64,${source.toString('base64')}`);
}
const api = mode === '--original' ? await loadOriginal(target) : await import(candidateEntry);

function record(name, entryId, evaluate, status, goalId) {
  const id = `${project}-R-${name}`;
  if (caseFilter && caseFilter !== id) return;
  try {
    const result = evaluate(api);
    rows.push({ id, goalId, entryId, status, detail: result ?? 'Executed supplemental assertion(s).' });
  } catch (error) {
    rows.push({ id, goalId, entryId, status: 'fail', detail: error.stack });
  }
}

function check(name, entryId, evaluate, goal = goalId) {
  record(name, entryId, evaluate, 'pass', goal);
}

check('repeated-negation', 'repetition', ({default: mri}) => {
  const result = mri(['--no-cache', '--cache', '--no-cache']);
  assert.deepEqual(result, { _: [], cache: [false, true, false] });
});
check('short-group-repetition-and-alias', 'short-groups', ({default: mri}) => {
  const result = mri(['-ac', '07', '-ac', '08'], {
    alias: { code: 'c' }, string: 'code',
  });
  assert.deepEqual(result, { _: [], a: [true, true], c: ['07', '08'], code: ['07', '08'] });
});
check('boolean-pushback-preserves-numeric-text', 'boolean-values', ({default: mri}) => {
  const result = mri(['--toggle', '07', '--toggle', 'false', '--', '--toggle', '0'], {
    boolean: 'toggle',
  });
  assert.deepEqual(result, { _: ['07', '--toggle', '0'], toggle: [true, false] });
}, 'mri-options');
check('signed-and-exponent-long-assignment', 'long-values', ({default: mri}) => {
  const result = mri(['--delta=-2.5', '--limit=2e3', '07']);
  assert.deepEqual(result, { _: ['07'], delta: -2.5, limit: 2000 });
});
check('unknown-callback-falsy-return-stops', 'unknown-stop', ({default: mri}) => {
  const seen = [];
  const result = mri(['--known', 'yes', '--missing', '--another'], {
    alias: { known: 'k' },
    unknown(flag) { seen.push(flag); return 0; },
  });
  assert.equal(result, 0);
  assert.deepEqual(seen, ['--missing']);
}, 'mri-options');

if (rows.length === 0) throw new Error(`Unknown review case ${caseFilter}`);
console.log(JSON.stringify(rows, null, 2));
