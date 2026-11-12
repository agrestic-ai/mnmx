import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const [target, mode, caseFilter] = process.argv.slice(2);
if (!target) throw new Error('Supply a candidate directory or an original directory with --original.');

const goalId = 'qss-decode';
const project = 'qss';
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

function observe(name, entryId, evaluate, goal = goalId) {
  record(name, entryId, evaluate, 'ambiguous', goal);
}


check('all-omitted-literal-prefix', 'literal-prefix', ({encode}) => {
  assert.equal(encode({ items: [], absent: undefined }, 'raw::'), 'raw::');
  assert.equal(encode({ items: [], text: '💫+&', absent: undefined, keep: null }, 'raw::'),
    'raw::text=%F0%9F%92%AB%2B%26&keep=null');
}, 'qss-encode');
check('bare-repeated-values', 'repeated-keys', ({decode}) => {
  assert.deepEqual(decode('item&next=%3D%2B&item=false&item=1.5&item='), {
    item: ['', false, 1.5, ''], next: '=+',
  });
});
check('signed-scientific-and-nonfinite', 'typed-values', ({decode}) => {
  assert.deepEqual(decode('neg=-0&delta=-2.5&scale=1e2&limit=1e999&word=Infinity'), {
    neg: -0, delta: -2.5, scale: 100, limit: '1e999', word: 'Infinity',
  });
});
check('malformed-utf8-later-pair', 'bad-escape', ({decode}) => {
  assert.throws(() => decode('ok=good&value=%C0%AF&after=3'), URIError);
  assert.throws(() => decode('ok=good&value=%ED%A0%80'), URIError);
});
observe('undefined-array-elements', 'array-values', ({encode}) => ({
  explicit: encode({ list: [1, undefined, null, 2] }),
  sparse: encode({ list: [, 1] }),
  reason: 'The contract addresses undefined scalar values but leaves undefined elements and array holes unspecified.',
}), 'qss-encode');
observe('numeric-grammar', 'typed-values', ({decode}) => ({
  parsed: decode('hex=0x10&padding=%20%20&wrapped=%202%20'),
  reason: 'The contract gives examples of numeric text without defining radix prefixes or trimming.',
}));

if (rows.length === 0) throw new Error(`Unknown review case ${caseFilter}`);
console.log(JSON.stringify(rows, null, 2));
