import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const cases = JSON.parse(await readFile(new URL('./breadth-cases.json', import.meta.url), 'utf8'));

const checks = {
  async 'p-limit-B01'() {
    const main = api.default;
    const limit = main(2);
    const first = Promise.withResolvers();
    const second = Promise.withResolvers();
    const started = Promise.withResolvers();
    const running = limit(() => first.promise);
    const alsoRunning = limit(() => {
      started.resolve();
      return second.promise;
    });
    await started.promise;

    limit.concurrency = 1;
    const queued = limit(() => 'queued');
    first.resolve('first');
    assert.equal(await running, 'first');
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(limit.activeCount, 1);
    assert.equal(limit.pendingCount, 1);

    second.resolve('second');
    assert.deepEqual(await Promise.all([alsoRunning, queued]), ['second', 'queued']);
  },
  async 'p-limit-B02'() {
    const main = api.default;
    const limit = main({concurrency: 1, rejectOnClear: true});
    const gate = Promise.withResolvers();
    const started = Promise.withResolvers();
    let droppedInvocations = 0;
    const running = limit(() => {
      started.resolve();
      return gate.promise;
    });
    await started.promise;
    const queued = [limit(() => droppedInvocations++), limit(() => droppedInvocations++)];
    const rejections = Promise.all(queued.map(task => assert.rejects(task, {name: 'AbortError'})));
    limit.clearQueue();
    await rejections;
    assert.equal(limit.pendingCount, 0);
    const afterClear = limit(() => 'new');
    gate.resolve('running');
    assert.deepEqual(await Promise.all([running, afterClear]), ['running', 'new']);
    assert.equal(droppedInvocations, 0);
  },
  async 'p-limit-B03'() {
    const release = Promise.withResolvers();
    const firstStarted = Promise.withResolvers();
    const secondStarted = Promise.withResolvers();
    const first = api.limitFunction((left, right) => {
      firstStarted.resolve();
      return release.promise.then(() => left + right);
    }, {concurrency: 1});
    const second = api.limitFunction((left, right) => {
      secondStarted.resolve();
      return release.promise.then(() => left * right);
    }, {concurrency: 1});

    const results = Promise.all([first(4, 5), second(4, 5)]);
    await Promise.all([firstStarted.promise, secondStarted.promise]);
    release.resolve();
    assert.deepEqual(await results, [9, 20]);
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
