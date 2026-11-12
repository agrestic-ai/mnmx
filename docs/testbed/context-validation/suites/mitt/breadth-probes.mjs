import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const cases = JSON.parse(await readFile(new URL('./breadth-cases.json', import.meta.url), 'utf8'));

const checks = {
  "mitt-B-wildcard-throw"(api) {
    const emitter = api.default();
    const calls = [];
    const error = new Error('wildcard failed');
    emitter.on('event', () => calls.push('typed'));
    emitter.on('*', () => { throw error; });
    emitter.on('*', () => calls.push('late'));
    assert.throws(() => emitter.emit('event'), thrown => thrown === error);
    assert.deepEqual(calls, ['typed']);
  },
  "mitt-B-duplicate-removal-order"(api) {
    const emitter = api.default();
    const calls = [];
    const duplicate = () => calls.push('duplicate');
    emitter.on('event', () => calls.push('first'));
    emitter.on('event', duplicate);
    emitter.on('event', duplicate);
    emitter.on('event', () => calls.push('last'));
    emitter.off('event', duplicate);
    emitter.emit('event');
    assert.deepEqual(calls, ['first', 'duplicate', 'last']);
  },
  "mitt-B-external-map-updates"(api) {
    const all = new Map();
    const emitter = api.default(all);
    const event = Symbol('event');
    const calls = [];
    emitter.on(event, () => calls.push('old'));
    assert.ok(all.has(event));
    all.set(event, [value => calls.push(value)]);
    emitter.emit(event, 0);
    emitter.all.clear();
    emitter.emit(event, 1);
    assert.deepEqual(calls, [0]);
    assert.equal(all.size, 0);
  },
};

const [candidate, mode] = process.argv.slice(2);
let api;
let loadError;
try {
  if (mode === '--original') {
    const {load} = await import('./evaluator/original-adapter.mjs');
    api = await load(candidate);
  } else {
    const entry = mode === '--entry' ? candidate : resolve(candidate, 'index.js');
    api = await import(pathToFileURL(entry).href);
  }
} catch (error) {
  loadError = error;
}

const rows = cases.map(({id, goalId, entryId, scenario}) => {
  if (loadError) return {id, goalId, entryId, status: 'unsupported', detail: loadError.message};
  try {
    checks[id](api);
    return {id, goalId, entryId, status: 'pass', detail: scenario};
  } catch (error) {
    return {id, goalId, entryId, status: 'fail', detail: error.stack};
  }
});
console.log(JSON.stringify(rows, null, 2));
