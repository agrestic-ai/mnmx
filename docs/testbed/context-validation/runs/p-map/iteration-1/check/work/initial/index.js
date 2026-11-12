export const pMapSkip = Symbol('pMapSkip');

/** Map an iterable with a bounded number of outstanding items. */
export default async function pMap(iterable, mapper, options = {}) {
  if (typeof mapper !== 'function') throw new TypeError('Mapper must be a function');
  const {concurrency = Infinity, stopOnError = true, signal} = options;
  if (concurrency !== Infinity && (!Number.isInteger(concurrency) || concurrency < 1)) {
    throw new TypeError('Concurrency must be a positive integer or Infinity');
  }
  if (signal?.aborted) throw signal.reason;

  const iteratorMethod = iterable?.[Symbol.asyncIterator] ?? iterable?.[Symbol.iterator];
  if (typeof iteratorMethod !== 'function') throw new TypeError('Expected an iterable');
  const iterator = iteratorMethod.call(iterable);

  return new Promise((resolve, reject) => {
    const results = [];
    const errors = [];
    let active = 0;
    let index = 0;
    let ended = false;
    let settled = false;
    let pumping = false;

    const cleanup = () => signal?.removeEventListener('abort', onAbort);
    const fail = error => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(error);
    };
    const onAbort = () => fail(signal.reason);
    signal?.addEventListener('abort', onAbort, {once: true});
    // Handle an abort occurring between the initial check and listener registration.
    if (signal?.aborted) { onAbort(); return; }

    const finish = () => {
      if (!settled && ended && active === 0) {
        settled = true;
        cleanup();
        const failures = errors.filter(entry => entry !== undefined).map(entry => entry.error);
        if (failures.length) reject(new AggregateError(failures));
        else resolve(results.filter(value => value !== pMapSkip));
      }
    };

    const run = async (value, itemIndex) => {
      try {
        const input = await value;
        if (settled) return;
        results[itemIndex] = await mapper(input, itemIndex);
      } catch (error) {
        if (stopOnError) fail(error);
        else errors[itemIndex] = {error};
      } finally {
        active--;
        finish();
        void pump();
      }
    };

    const pump = async () => {
      if (pumping || settled || ended) return;
      pumping = true;
      try {
        while (!settled && !ended && active < concurrency) {
          const item = await iterator.next();
          if (settled) break;
          if (item.done) { ended = true; break; }
          const itemIndex = index++;
          active++;
          void run(item.value, itemIndex);
        }
      } catch (error) {
        fail(error);
      } finally {
        pumping = false;
        finish();
        // A mapper may have completed while iterator.next() was pending.
        if (!settled && !ended && active < concurrency) void pump();
      }
    };
    void pump();
  });
}
