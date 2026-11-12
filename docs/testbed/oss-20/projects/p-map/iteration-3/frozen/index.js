export const pMapSkip = Symbol('pMapSkip');

export default async function pMap(iterable, mapper, options = {}) {
  const {concurrency = Infinity, stopOnError = true, signal} = options;
  if (typeof mapper !== 'function') throw new TypeError('mapper must be a function');
  if (typeof concurrency !== 'number' || concurrency < 1 || (!Number.isInteger(concurrency) && concurrency !== Infinity)) throw new TypeError('concurrency must be a positive integer or Infinity');
  if (signal?.aborted) throw signal.reason;
  const iterator = iterable[Symbol.asyncIterator]?.() ?? iterable[Symbol.iterator]?.();
  if (!iterator) throw new TypeError('input must be iterable');
  return new Promise((resolve, reject) => {
    const results = [], errors = [];
    let active = 0, index = 0, done = false, settled = false, pumping = false;
    const cleanup = () => signal?.removeEventListener('abort', onAbort);
    const fail = error => { if (!settled) { settled = true; cleanup(); reject(error); } };
    const onAbort = () => fail(signal.reason);
    signal?.addEventListener('abort', onAbort, {once: true});
    const finish = () => {
      if (!settled && done && active === 0) {
        settled = true; cleanup();
        const failures = errors.filter(entry => entry !== undefined).map(entry => entry.error);
        if (failures.length) reject(new AggregateError(failures));
        else resolve(results.filter(value => value !== pMapSkip));
      }
    };
    async function pump() {
      if (pumping || settled) return;
      pumping = true;
      try {
        while (!done && !settled && active < concurrency) {
          const item = await iterator.next();
          if (settled) break;
          if (item.done) { done = true; break; }
          const current = index++;
          active++;
          Promise.resolve(item.value).then(value => mapper(value, current)).then(value => { results[current] = value; }, error => {
            if (stopOnError) fail(error);
            else errors[current] = {error};
          }).finally(() => { active--; finish(); void pump(); });
        }
      } catch (error) { fail(error); }
      finally { pumping = false; finish(); if (!done && !settled && active < concurrency) void pump(); }
    }
    void pump();
  });
}
