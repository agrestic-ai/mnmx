import test from 'node:test';
import assert from 'node:assert/strict';
import pTimeout, {TimeoutError} from '../index.js';

const never = () => new Promise(() => {});
const deferred = () => { let resolve, reject; const promise = new Promise((a, b) => {resolve = a; reject = b;}); return {promise, resolve, reject}; };

function timers() {
  let callback, id = 0;
  const cleared = [];
  return {setTimeout(fn, ms) {callback = fn; assert.equal(ms, 25); return ++id;}, clearTimeout(handle) {cleared.push(handle);}, fire() {callback();}, cleared};
}

test('fulfillment and rejection preserve input outcomes and clear timers', async () => {
  const clock = timers();
  assert.equal(await pTimeout(Promise.resolve(42), {milliseconds: 25, customTimers: clock}), 42);
  assert.deepEqual(clock.cleared, [1]);
  const error = new Error('input');
  const clock2 = timers();
  await assert.rejects(pTimeout(Promise.reject(error), {milliseconds: 25, customTimers: clock2}), e => e === error);
  assert.deepEqual(clock2.cleared, [1]);
});

test('timeout errors, custom messages and silent mode', async () => {
  await assert.rejects(pTimeout(never(), {milliseconds: 5}), TimeoutError);
  await assert.rejects(pTimeout(never(), {milliseconds: 5, message: 'slow'}), e => e instanceof TimeoutError && e.message === 'slow');
  const error = new Error('custom');
  await assert.rejects(pTimeout(never(), {milliseconds: 5, message: error}), e => e === error);
  assert.equal(await pTimeout(never(), {milliseconds: 5, message: false}), undefined);
});

test('fallback adopts values and rejections, and claims settlement at deadline', async () => {
  const clock = timers(), source = deferred(), replacement = deferred();
  const result = pTimeout(source.promise, {milliseconds: 25, customTimers: clock, fallback: () => replacement.promise});
  clock.fire(); source.resolve('late'); replacement.resolve('fallback');
  assert.equal(await result, 'fallback');
  const error = new Error('fallback');
  await assert.rejects(pTimeout(never(), {milliseconds: 5, fallback: () => Promise.reject(error)}), e => e === error);
  await assert.rejects(pTimeout(never(), {milliseconds: 5, fallback: () => {throw error;}}), e => e === error);
});

test('invalid milliseconds reject TypeError', async () => {
  for (const milliseconds of [0, -1, NaN, '1', undefined]) {
    const result = pTimeout(never(), {milliseconds});
    assert.equal(typeof result.clear, 'function');
    await assert.rejects(result, TypeError);
  }
});

test('clear disables timeout and keeps input and abort live', async () => {
  const clock = timers(), source = deferred();
  const result = pTimeout(source.promise, {milliseconds: 25, customTimers: clock});
  result.clear(); result.clear();
  assert.deepEqual(clock.cleared, [1]);
  source.resolve('later');
  assert.equal(await result, 'later');
});

test('abort uses reason, including already aborted signal before resolved input', async () => {
  const controller = new AbortController(), reason = new Error('aborted'), clock = timers();
  const result = pTimeout(never(), {milliseconds: 25, customTimers: clock, signal: controller.signal});
  controller.abort(reason);
  await assert.rejects(result, e => e === reason);
  assert.deepEqual(clock.cleared, [1]);
  await assert.rejects(pTimeout(Promise.resolve(1), {milliseconds: Infinity, signal: controller.signal}), e => e === reason);
});

test('timeout calls cancel; infinity schedules no timer', async () => {
  const clock = timers(), input = never(); let calls = 0;
  input.cancel = () => {calls++;};
  const result = pTimeout(input, {milliseconds: 25, customTimers: clock, message: false});
  clock.fire(); await result;
  assert.equal(calls, 1);
  const noTimers = {setTimeout() {throw Error('scheduled');}, clearTimeout() {throw Error('cleared');}};
  const infinite = pTimeout(Promise.resolve('ok'), {milliseconds: Infinity, customTimers: noTimers});
  infinite.clear();
  assert.equal(await infinite, 'ok');
});
