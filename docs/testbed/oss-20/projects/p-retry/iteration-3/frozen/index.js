export class AbortError extends Error {
  constructor(error) {
    const originalError = error instanceof Error ? error : new Error(error);
    super(originalError.message, {cause: originalError});
    this.name = 'AbortError';
    this.originalError = originalError;
  }
}

function delay(ms, signal) {
  if (signal?.aborted) return Promise.reject(signal.reason);
  return new Promise((resolve, reject) => {
    let timer;
    const abort = () => { clearTimeout(timer); reject(signal.reason); };
    timer = setTimeout(() => { signal?.removeEventListener('abort', abort); resolve(); }, ms);
    signal?.addEventListener('abort', abort, {once: true});
  });
}

export default async function pRetry(input, options = {}) {
  const {minTimeout = 1000, factor = 2, maxTimeout = Infinity, onFailedAttempt, shouldRetry, signal} = options;
  const retries = options.retries ?? 10;
  if (typeof retries !== 'number' || retries < 0 || (!Number.isInteger(retries) && retries !== Infinity)) throw new TypeError('retries must be a nonnegative integer or Infinity');
  if (signal?.aborted) throw signal.reason;
  let attemptNumber = 1;
  for (;;) {
    if (signal?.aborted) throw signal.reason;
    try { return await input(attemptNumber); }
    catch (error) {
      if (error instanceof AbortError) throw error.originalError;
      if (error instanceof TypeError) throw error;
      if (signal?.aborted) throw signal.reason;
      const retriesConsumed = attemptNumber - 1;
      const retriesLeft = retries === Infinity ? Infinity : retries - retriesConsumed;
      const retryDelay = Math.min(maxTimeout, minTimeout * factor ** retriesConsumed);
      const context = {error, attemptNumber, retriesLeft, retriesConsumed, retryDelay};
      await onFailedAttempt?.(context);
      if (signal?.aborted) throw signal.reason;
      if (retriesLeft <= 0) throw error;
      if (shouldRetry && !await shouldRetry(context)) throw error;
      if (signal?.aborted) throw signal.reason;
      if (retryDelay > 0) await delay(retryDelay, signal);
      attemptNumber++;
    }
  }
}

export function makeRetriable(fn, options) {
  return function (...args) { return pRetry(() => fn.apply(this, args), options); };
}
