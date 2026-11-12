import {test} from 'node:test';
import assert from 'node:assert/strict';
import pMap, {pMapSkip} from './index.js';
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

test('order, promised values, indices, skip and empty', async () => {
  assert.deepEqual(await pMap([], x => x), []);
  assert.deepEqual(await pMap([Promise.resolve(1), 2, 3], async (v, i) => { await sleep((3-i)*5); return i === 1 ? pMapSkip : [v, i]; }), [[1, 0], [3, 2]]);
});
test('concurrency bounds mapper invocations and async source works', async () => {
  async function* source() { yield 1; yield 2; yield 3; yield 4; }
  let active = 0, peak = 0;
  const values = await pMap(source(), async v => { active++; peak = Math.max(active, peak); await sleep(10); active--; return v * 2; }, {concurrency: 2});
  assert.deepEqual(values, [2, 4, 6, 8]); assert.equal(peak, 2);
});
test('rejects original or aggregates in input order', async () => {
  const a = new Error('a'), b = new Error('b');
  await assert.rejects(pMap([1], () => { throw a; }), e => e === a);
  const visited = [];
  await assert.rejects(pMap([0, 1, 2], async n => { visited.push(n); await sleep((2-n)*5); if (n !== 1) throw n === 0 ? a : b; return n; }, {stopOnError: false, concurrency: 3}), e => e instanceof AggregateError && e.errors[0] === a && e.errors[1] === b);
  assert.deepEqual(visited, [0, 1, 2]);
});
test('validation and abort', async () => {
  for (const concurrency of [0, -1, 1.5, NaN, '2']) await assert.rejects(pMap([], x => x, {concurrency}), TypeError);
  await assert.rejects(pMap([], null), TypeError);
  const controller = new AbortController(), reason = Error('stop'); controller.abort(reason);
  await assert.rejects(pMap([1], () => { throw Error('called'); }, {signal: controller.signal}), e => e === reason);
});
