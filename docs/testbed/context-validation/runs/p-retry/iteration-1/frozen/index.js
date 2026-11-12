export class AbortError extends Error {
  constructor(error) {
    const originalError = typeof error === 'string' ? new Error(error) : error;
    super(originalError.message);
    this.name = 'AbortError';
    this.originalError = originalError;
  }
}

function throwIfAborted(signal) {
  if (signal?.aborted) throw signal.reason;
}

function delay(milliseconds, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(signal.reason);
      return;
    }
    let timer;
    const onAbort = () => {
      clearTimeout(timer);
      signal.removeEventListener('abort', onAbort);
      reject(signal.reason);
    };
    timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, milliseconds);
    signal?.addEventListener('abort', onAbort, {once: true});
  });
}

export default async function pRetry(input, options = {}) {
  const retries = options.retries ?? 10;
  if (typeof retries !== 'number' || Number.isNaN(retries) || retries < 0 || (retries !== Infinity && !Number.isInteger(retries))) {
    throw new TypeError('retries must be a nonnegative integer or Infinity');
  }
  const {minTimeout = 1000, factor = 2, maxTimeout = Infinity, signal, onFailedAttempt, shouldRetry} = options;
  let attemptNumber = 1;
  for (;;) {
    throwIfAborted(signal);
    try {
      return await input(attemptNumber);
    } catch (error) {
      if (error instanceof AbortError) throw error.originalError;
      if (error instanceof TypeError) throw error;
      throwIfAborted(signal);
      const retriesConsumed = attemptNumber - 1;
      const retriesLeft = retries === Infinity ? Infinity : retries - retriesConsumed;
      const retryDelay = retriesLeft > 0 ? Math.min(maxTimeout, minTimeout * factor ** retriesConsumed) : 0;
      const context = {error, attemptNumber, retriesLeft, retriesConsumed, retryDelay};
      await onFailedAttempt?.(context);
      throwIfAborted(signal);
      if (retriesLeft <= 0) throw error;
      if (shouldRetry && !(await shouldRetry(context))) throw error;
      throwIfAborted(signal);
      if (retryDelay > 0) await delay(retryDelay, signal);
      attemptNumber++;
    }
  }
}

export function makeRetriable(fn, options) {
  return function (...args) {
    return pRetry(() => fn.apply(this, args), options);
  };
}
