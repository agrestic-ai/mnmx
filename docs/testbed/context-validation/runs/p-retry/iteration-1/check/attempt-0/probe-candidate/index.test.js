import test from 'node:test';
import assert from 'node:assert/strict';
import pRetry, {AbortError, makeRetriable} from './index.js';

test('returns the first success and counts retries from attempt one', async () => {
  const result = {};
  const seen = [];
  assert.equal(await pRetry(n => { seen.push(n); if (n < 3) throw new Error('no'); return result; }, {retries: 2, minTimeout: 0}), result);
  assert.deepEqual(seen, [1, 2, 3]);
});

test('exhaustion returns the final error and reports every failure, including zero retries', async () => {
  for (const retries of [0, 2]) {
    const errors = Array.from({length: retries + 1}, (_, n) => new Error(String(n)));
    const contexts = [];
    let calls = 0;
    await assert.rejects(pRetry(() => { throw errors[calls++]; }, {retries, minTimeout: 0, onFailedAttempt: c => contexts.push(c)}), e => e === errors.at(-1));
    assert.equal(calls, retries + 1);
    assert.deepEqual(contexts.map(({attemptNumber, retriesConsumed, retriesLeft}) => [attemptNumber, retriesConsumed, retriesLeft]), errors.map((_, i) => [i + 1, i, retries - i]));
    assert.equal(contexts.at(-1).error, errors.at(-1));
  }
});

test('hooks are awaited, have delay context, and policy may stop retries', async () => {
  const events = [];
  const failure = new Error('failed');
  await assert.rejects(pRetry(n => { events.push(`input${n}`); throw failure; }, {
    retries: 3, minTimeout: 2, factor: 3, maxTimeout: 5,
    async onFailedAttempt(c) { events.push(`hook${c.retryDelay}`); await Promise.resolve(); events.push('hook-end'); },
    async shouldRetry(c) { events.push(`policy${c.attemptNumber}`); return c.attemptNumber < 2; }
  }), e => e === failure);
  assert.deepEqual(events, ['input1', 'hook2', 'hook-end', 'policy1', 'input2', 'hook5', 'hook-end', 'policy2']);
});

test('abort errors and ordinary type errors are terminal', async () => {
  const original = new Error('stop');
  let calls = 0;
  await assert.rejects(pRetry(() => { calls++; throw new AbortError(original); }, {minTimeout: 0}), e => e === original);
  assert.equal(calls, 1);
  const wrapped = new AbortError('message');
  assert.equal(wrapped.originalError.message, 'message');
  const typeError = new TypeError('bad');
  await assert.rejects(pRetry(() => { calls++; throw typeError; }, {minTimeout: 0}), e => e === typeError);
  assert.equal(calls, 2);
});

test('signals stop before starting and interrupt a pending retry delay', async () => {
  const controller = new AbortController();
  const reason = new Error('cancel');
  controller.abort(reason);
  let calls = 0;
  await assert.rejects(pRetry(() => { calls++; }, {signal: controller.signal}), e => e === reason);
  assert.equal(calls, 0);
  const later = new AbortController();
  const pending = pRetry(() => { calls++; throw new Error('retry'); }, {signal: later.signal, minTimeout: 10000});
  setTimeout(() => later.abort(reason), 10);
  await assert.rejects(pending, e => e === reason);
  assert.equal(calls, 1);
});

test('validates retries before running input and accepts default and Infinity', async () => {
  for (const retries of [-1, 1.5, NaN, -Infinity, '2', {}, true]) {
    let called = false;
    await assert.rejects(pRetry(() => { called = true; }, {retries}), TypeError);
    assert.equal(called, false);
  }
  for (const retries of [undefined, null, Infinity]) {
    let calls = 0;
    assert.equal(await pRetry(() => { if (++calls < 2) throw new Error(); return calls; }, {retries, minTimeout: 0}), 2);
  }
});

test('makeRetriable forwards receiver and arguments on each call', async () => {
  const receiver = {calls: [], run: makeRetriable(function (...args) { this.calls.push(args); if (this.calls.length === 1) throw new Error(); return this; }, {minTimeout: 0})};
  assert.equal(await receiver.run('x', 42), receiver);
  assert.deepEqual(receiver.calls, [['x', 42], ['x', 42]]);
});

test('waits between failed attempts with capped exponential backoff', async () => {
  const times = [];
  const value = await pRetry(n => { times.push(performance.now()); if (n < 3) throw new Error('again'); return 'ok'; }, {retries: 2, minTimeout: 30, factor: 3, maxTimeout: 40});
  assert.equal(value, 'ok');
  assert.ok(times[1] - times[0] >= 20);
  assert.ok(times[2] - times[1] >= 30);
});

test('default retry count permits ten additional attempts', async () => {
  let calls = 0;
  const failure = new Error('no');
  await assert.rejects(pRetry(() => { calls++; throw failure; }, {minTimeout: 0}), e => e === failure);
  assert.equal(calls, 11);
});
