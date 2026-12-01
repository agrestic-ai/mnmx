import assert from 'node:assert/strict';
import {test} from 'node:test';
import {tokenBudget} from '../src/token-budget.mjs';

const request = {model: 'gpt-6-luna', usage: {inputTokens: 110576, cachedInputTokens: 61696, outputTokens: 452}};

test('costs cached and uncached input once and admits at the exact remaining balance', () => {
  const cost = 5730960;
  const budget = {dailyLimitNanoUsd: cost + 20, reservedNanoUsd: 10, settledNanoUsd: 10};
  const quote = tokenBudget({...request, budget});
  assert.equal(quote.estimatedNanoUsd, cost);
  assert.equal(quote.admission.allowed, true);
  assert.equal(tokenBudget({...request, budget: {...budget, reservedNanoUsd: 11}}).admission.allowed, false);
});

test('prices cache writes separately and requires measured counts', () => {
  const usage = {inputTokens: 3, cachedInputTokens: 1, cacheWriteTokens: 1, outputTokens: 1};
  assert.equal(tokenBudget({...request, usage}).estimatedNanoUsd, 735);
  assert.equal(tokenBudget({...request, usage, context: 'long'}).estimatedNanoUsd, 1220);
  for (const invalid of [{...usage, inputTokens: 1}, {...usage, outputTokens: null}, {}, {...usage, inputTokens: 1e18}])
    assert.throws(() => tokenBudget({...request, usage: invalid}));
});
