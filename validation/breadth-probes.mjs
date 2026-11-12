import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const cases = JSON.parse(await readFile(new URL('./breadth-cases.json', import.meta.url), 'utf8'));

const checks = {
  async 'p-timeout-B01'() {
    const main = api.default;
    const handle = {};
    const registered = Promise.withResolvers();
    const cleared = [];
    const customTimers = {
      setTimeout(callback, milliseconds) {
        assert.equal(milliseconds, 12.5);
        registered.resolve(callback);
        return handle;
      },
      clearTimeout(timer) {
        cleared.push(timer);
      },
    };
    const input = new Promise(() => {});
    const result = main(input, {milliseconds: 12.5, customTimers});
    const rejection = assert.rejects(result, error =>
      error instanceof Error && error instanceof api.TimeoutError);
    const fire = await registered.promise;
    assert.equal(typeof fire, 'function');
    fire();
    await rejection;
    assert.equal(cleared.length, 1);
    assert.equal(cleared[0], handle);
  },
  async 'p-timeout-B02'() {
    const main = api.default;
    const input = Promise.withResolvers();
    const value = {};
    let timerCalls = 0;
    const customTimers = {
      setTimeout() {
        timerCalls++;
      },
      clearTimeout() {
        timerCalls++;
      },
    };
    const result = main(input.promise, {milliseconds: Infinity, customTimers});
    result.clear();
    input.resolve(value);
    assert.equal(await result, value);
    assert.equal(timerCalls, 0);
  },
  async 'p-timeout-B03'() {
    const main = api.default;
    const controller = new AbortController();
    const handle = {};
    const registered = Promise.withResolvers();
    let clears = 0;
    const customTimers = {
      setTimeout() {
        registered.resolve();
        return handle;
      },
      clearTimeout(value) {
        assert.equal(value, handle);
        clears++;
      },
    };
    const result = main(new Promise(() => {}), {
      milliseconds: 50, signal: controller.signal, customTimers,
    });
    const rejection = assert.rejects(result, reason => reason === null);
    await registered.promise;
    controller.abort(null);
    await rejection;
    assert.equal(clears, 1);
  },
};

const candidate = process.argv[2];
const entry = process.argv[3] ?? resolve(candidate, 'index.js');
const api = await import(pathToFileURL(entry).href);
const results = [];

for (const entry of cases) {
  let timer;
  try {
    await Promise.race([
      checks[entry.id](),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error('Case exceeded 3000 ms')), 3000);
      }),
    ]);
    results.push({...entry, status: 'pass', detail: entry.scenario});
  } catch (error) {
    results.push({...entry, status: 'fail', detail: error?.stack ?? String(error)});
  } finally {
    clearTimeout(timer);
  }
}
console.log(JSON.stringify(results, null, 2));
