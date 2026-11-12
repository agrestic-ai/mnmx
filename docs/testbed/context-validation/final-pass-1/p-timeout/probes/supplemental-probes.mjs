import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const cases = JSON.parse(await readFile(new URL('./supplemental-cases.json', import.meta.url), 'utf8'));
const candidateEntry = process.argv[3] ?? resolve(process.argv[2], 'index.js');
const api = await import(pathToFileURL(candidateEntry).href);

function deferred() {
  const {promise, resolve, reject} = Promise.withResolvers();
  // A failing assertion may leave a promise behind while its case finishes.
  void promise.catch(() => {});
  return {promise, resolve, reject};
}

const turn = () => new Promise(resolve => setImmediate(resolve));

const checks = {
  async 'p-timeout-R01'() {
    const work = deferred();
    const fallback = deferred();
    const identity = {};
    const calls = [];
    const handle = {};
    let expire;
    work.promise.cancel = function () {
      assert.equal(this, work.promise);
      calls.push('cancel');
    };
    const result = api.default(work.promise, {
      milliseconds: 80,
      customTimers: {
        setTimeout(callback, delay) { assert.equal(delay, 80); expire = callback; return handle; },
        clearTimeout(value) { assert.equal(value, handle); calls.push('clear'); },
      },
      fallback() { calls.push('fallback'); return fallback.promise; },
    });
    assert.deepEqual(calls, []);
    expire();
    work.resolve('late input');
    fallback.resolve(identity);
    assert.equal(await result, identity);
    for (const event of ['cancel', 'fallback', 'clear']) assert.equal(calls.filter(call => call === event).length, 1);
  },
  async 'p-timeout-R02'() {
    const controller = new AbortController();
    const reason = {kind: 'abort'};
    const inputError = new Error('losing input rejection');
    const unhandled = [];
    const listener = error => unhandled.push(error);
    controller.abort(reason);
    process.on('unhandledRejection', listener);
    try {
      const input = Promise.reject(inputError);
      const observed = await api.default(input, {milliseconds: 50, signal: controller.signal}).then(
        value => ({fulfilled: true, value}), error => ({fulfilled: false, error}),
      );
      await turn();
      assert.equal(observed.fulfilled, false);
      assert.equal(observed.error, reason);
      assert.equal(unhandled.length, 0, 'input rejection must have a handler');
    } finally {
      process.removeListener('unhandledRejection', listener);
    }
  },
  async 'p-timeout-R03'() {
    const controller = new AbortController();
    const work = deferred();
    const reason = {kind: 'abort'};
    const timerCalls = [];
    const result = api.default(work.promise, {
      milliseconds: Infinity,
      signal: controller.signal,
      customTimers: {setTimeout() { timerCalls.push('set'); }, clearTimeout() { timerCalls.push('clear'); }},
    });
    const rejection = assert.rejects(result, error => error === reason);
    controller.abort(reason);
    work.resolve('late input');
    await rejection;
    result.clear();
    assert.deepEqual(timerCalls, []);
  },
};

const results = [];
for (const {id, goalId, entryId} of cases) {
  let timeout;
  try {
    await Promise.race([
      checks[id](),
      new Promise((_, reject) => {
        timeout = setTimeout(() => reject(new Error('Case exceeded 3000 ms')), 3000);
      }),
    ]);
    results.push({id, goalId, entryId, status: 'pass', detail: 'Observable assertions passed.'});
  } catch (error) {
    results.push({id, goalId, entryId, status: 'fail', detail: String(error)});
  } finally {
    clearTimeout(timeout);
  }
}
console.log(JSON.stringify(results, null, 2));
