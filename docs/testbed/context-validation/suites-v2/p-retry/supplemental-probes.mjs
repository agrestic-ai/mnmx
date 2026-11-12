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
  async 'p-retry-R01'() {
    const failure = new Error('try again');
    const identity = {};
    const hook = deferred();
    const policy = deferred();
    const order = [];
    const retrying = api.default(attempt => {
      order.push('attempt ' + attempt);
      if (attempt === 1) throw failure;
      return identity;
    }, {
      retries: Infinity, minTimeout: 0,
      async onFailedAttempt(context) {
        assert.equal(context.error, failure);
        assert.equal(context.attemptNumber, 1);
        assert.equal(context.retriesLeft, Infinity);
        assert.equal(context.retriesConsumed, 0);
        assert.equal(context.retryDelay, 0);
        order.push('hook');
        await hook.promise;
      },
      async shouldRetry(context) {
        assert.equal(context.error, failure);
        order.push('policy');
        return policy.promise;
      },
    });
    try {
      await turn();
      assert.deepEqual(order, ['attempt 1', 'hook']);
      hook.resolve();
      await turn();
      assert.deepEqual(order, ['attempt 1', 'hook', 'policy']);
      policy.resolve(true);
      assert.equal(await retrying, identity);
      assert.deepEqual(order, ['attempt 1', 'hook', 'policy', 'attempt 2']);
    } finally { hook.resolve(); policy.resolve(true); }
  },
  async 'p-retry-R02'() {
    const failure = new TypeError('callback bug');
    const reports = [];
    let calls = 0;
    await assert.rejects(api.default(() => {
      calls++;
      throw failure;
    }, {retries: 3, minTimeout: 1, onFailedAttempt: context => reports.push(context)}),
    error => error === failure);
    assert.equal(calls, 1);
    assert.equal(reports.length, 1);
    assert.equal(reports[0].error, failure);
    assert.equal(reports[0].attemptNumber, 1);
    assert.equal(reports[0].retriesConsumed, 0);
    assert.equal(reports[0].retriesLeft, 3);
    assert.equal(reports[0].retryDelay, 0);
  },
  async 'p-retry-R05'() {
    const error = new Error('still retrying');
    let reported = 0;
    const result = await api.default(attempt => {
      if (attempt <= 1026) throw error;
      return attempt;
    }, {
      retries: Infinity,
      minTimeout: 0,
      onFailedAttempt(context) {
        reported++;
        assert.equal(context.error, error);
        assert.equal(context.attemptNumber, reported);
        assert.equal(context.retriesConsumed, reported - 1);
        assert.equal(context.retriesLeft, Infinity);
        assert.equal(context.retryDelay, 0, 'zero minimum at attempt ' + reported);
      },
    });
    assert.equal(reported, 1026);
    assert.equal(result, 1027);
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
