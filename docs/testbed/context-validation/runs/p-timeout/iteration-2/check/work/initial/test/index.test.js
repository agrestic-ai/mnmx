import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import pTimeout, {TimeoutError} from '../index.js';

const pending = () => new Promise(() => {});
const deferred = () => {
  let resolve, reject;
  const promise = new Promise((res, rej) => { resolve = res; reject = rej; });
  return {promise, resolve, reject};
};
function timers() {
  let callback, active = false, clears = 0, delay;
  return {
    setTimeout(fn, ms) { callback = fn; delay = ms; active = true; return 42; },
    clearTimeout(id) { assert.equal(id, 42); active = false; clears++; },
    fire() { if (active) callback(); },
    get active() { return active; }, get clears() { return clears; }, get delay() { return delay; },
  };
}

test('forwards fulfillment and original rejection and clears timer', async () => {
  const a = timers();
  assert.equal(await pTimeout(Promise.resolve(123), {milliseconds: 70, customTimers: a}), 123);
  assert.equal(a.delay, 70); assert.equal(a.clears, 1); assert.equal(a.active, false);
  const error = new Error('original'); const b = timers();
  await assert.rejects(pTimeout(Promise.reject(error), {milliseconds: 20, customTimers: b}), e => e === error);
  assert.equal(b.clears, 1);
});

test('deadline, messages, silence, fallback and cancellation', async () => {
  async function expire(options = {}, input = pending()) {
    const clock = timers(); const result = pTimeout(input, {milliseconds: 10, ...options, customTimers: clock});
    clock.fire(); return result;
  }
  await assert.rejects(expire(), e => e instanceof TimeoutError && e.name === 'TimeoutError');
  await assert.rejects(expire({message: 'late'}), e => e instanceof TimeoutError && e.message === 'late');
  const error = new Error('custom');
  await assert.rejects(expire({message: error}), e => e === error);
  assert.equal(await expire({message: false}), undefined);
  assert.equal(await expire({fallback: () => Promise.resolve(8), message: false}), 8);
  await assert.rejects(expire({fallback: () => Promise.reject(error)}), e => e === error);
  await assert.rejects(expire({fallback: () => { throw error; }}), e => e === error);
  const input = pending(); let cancelled = 0; input.cancel = () => cancelled++;
  await expire({message: false}, input); assert.equal(cancelled, 1);
});

test('invalid milliseconds reject and Infinity does not schedule', async () => {
  for (const milliseconds of [0, -1, NaN, '1', undefined, -Infinity]) {
    await assert.rejects(pTimeout(pending(), {milliseconds}), TypeError);
  }
  const clock = timers(); const source = deferred();
  const result = pTimeout(source.promise, {milliseconds: Infinity, customTimers: clock});
  assert.equal(clock.active, false); source.resolve('done'); assert.equal(await result, 'done');
});

test('clear disables timeout and preserves later settlement', async () => {
  const clock = timers(); const source = deferred();
  const result = pTimeout(source.promise, {milliseconds: 5, customTimers: clock});
  result.clear(); result.clear(); clock.fire(); source.resolve('eventual');
  assert.equal(await result, 'eventual'); assert.equal(clock.clears, 1);
});

test('abort reason wins and cleans up; already aborted precedes fulfilled input', async () => {
  const controller = new AbortController(); const reason = new Error('stop'); const clock = timers();
  const result = pTimeout(pending(), {milliseconds: 10, signal: controller.signal, customTimers: clock});
  controller.abort(reason); await assert.rejects(result, e => e === reason); assert.equal(clock.clears, 1);
  const already = new AbortController(); already.abort(reason);
  await assert.rejects(pTimeout(Promise.resolve('value'), {milliseconds: Infinity, signal: already.signal}), e => e === reason);
});

test('already-aborted input rejection is observed in a standalone process', () => {
  const script = `import pTimeout from './index.js';
    const controller = new AbortController(); controller.abort(new Error('stop'));
    const input = new Promise((_, reject) => setTimeout(() => reject(new Error('late')), 10));
    await pTimeout(input, {milliseconds: 50, signal: controller.signal}).catch(() => {});
    await new Promise(resolve => setTimeout(resolve, 40));`;
  const child = spawnSync(process.execPath, ['--unhandled-rejections=strict', '--input-type=module', '-e', script], {cwd: new URL('..', import.meta.url), encoding: 'utf8'});
  assert.equal(child.status, 0, child.stderr);
});

test('real timer expires and later input rejection remains observed', async () => {
  const source = deferred();
  await assert.rejects(pTimeout(source.promise, {milliseconds: 10}), TimeoutError);
  source.reject(new Error('late'));
  await new Promise(resolve => setTimeout(resolve, 20));
});
