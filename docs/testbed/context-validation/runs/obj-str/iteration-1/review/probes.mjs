import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const [target, mode, caseFilter] = process.argv.slice(2);
if (!target) throw new Error('Supply a candidate directory or an original directory with --original.');

const goalId = 'obj-str-classes';
const project = 'obj-str';
const rows = [];
const candidateEntry = pathToFileURL(resolve(target, 'index.js')).href;
async function loadOriginal(directory) {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(resolve(directory, 'src/index.js'));
  return import(`data:text/javascript;base64,${source.toString('base64')}`);
}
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

check('literal-empty-key', 'literal-keys', ({default: objstr}) => {
  assert.equal(objstr({ '': true, tail: true }), ' tail');
  assert.equal(objstr({ head: true, '': true, tail: true }), 'head  tail');
  assert.equal(objstr({ head: true, '': true }), 'head ');
});
check('prototype-depth-and-shadow', 'inherited-enumerable', ({default: objstr}) => {
  const parent = Object.assign(Object.create({ ancestor: true, masked: true }), {
    parent: true, 2: true, duplicate: true,
  });
  const input = Object.assign(Object.create(parent), { own: true, 10: true, masked: 0, duplicate: true });
  assert.equal(objstr(Object.freeze(input)), '10 own duplicate 2 parent ancestor');
});
check('null-prototype-literal-names', 'include-truthy', ({default: objstr}) => {
  const input = Object.assign(Object.create(null), {
    ['__proto__']: true, constructor: true, toString: false,
  });
  assert.equal(objstr(input), '__proto__ constructor');
});

if (rows.length === 0) throw new Error(`Unknown review case ${caseFilter}`);
console.log(JSON.stringify(rows, null, 2));
