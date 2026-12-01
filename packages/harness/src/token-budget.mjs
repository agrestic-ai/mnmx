// Standard API-equivalent nanodollars per token. See the Luna model rate card.
const rates = {
  standard: {input: 100, cached: 10, write: 125, output: 500},
  long: {input: 200, cached: 20, write: 250, output: 750},
};

function count(value, name) {
  if (!Number.isSafeInteger(value) || value < 0) throw Error('Invalid ' + name);
  return value;
}

export function tokenBudget({model, context = 'standard', usage, budget}) {
  if (model !== 'gpt-6-luna') throw Error('Expected gpt-6-luna');
  if (!Object.hasOwn(rates, context)) throw Error('Unknown pricing context');
  const rate = rates[context];
  const input = count(usage?.inputTokens, 'inputTokens');
  const cached = count(usage?.cachedInputTokens, 'cachedInputTokens');
  const writes = count(usage?.cacheWriteTokens === undefined ? 0 : usage.cacheWriteTokens, 'cacheWriteTokens');
  const output = count(usage?.outputTokens, 'outputTokens');
  const uncached = input - cached - writes;
  if (uncached < 0) throw Error('Cached reads and writes exceed total input');
  const estimatedNanoUsd = count(uncached * rate.input + cached * rate.cached +
    writes * rate.write + output * rate.output, 'estimatedNanoUsd');
  const result = {model, context, rateCard: 'openai-luna-standard-2026-12-01', estimatedNanoUsd, estimatedUsd: estimatedNanoUsd / 1e9};
  if (budget !== undefined) {
    const limit = count(budget?.dailyLimitNanoUsd, 'dailyLimitNanoUsd');
    const used = count(budget?.settledNanoUsd, 'settledNanoUsd');
    const reserved = count(budget?.reservedNanoUsd, 'reservedNanoUsd');
    const remainingNanoUsd = Math.max(0, limit - used - reserved);
    result.admission = {allowed: used <= limit && reserved <= limit - used && estimatedNanoUsd <= remainingNanoUsd, remainingNanoUsd};
  }
  return result;
}
