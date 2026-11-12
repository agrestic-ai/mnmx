/** An explicit request to stop retrying, carrying the error to reject with. */
export class AbortError extends Error {
  constructor(error) {
    const originalError = typeof error === 'string' ? new Error(error) : error;
    super(originalError.message);
    this.name = 'AbortError';
    this.originalError = originalError;
  }
}

function delayFor(attempt, minTimeout, factor, maxTimeout) {
  // Avoid 0 * Infinity becoming NaN after many attempts.
  if (minTimeout === 0) return 0;
  return Math.min(minTimeout * factor ** (attempt - 1), maxTimeout);
}

function wait(delay, signal) {
  if (signal?.aborted) return Promise.reject(signal.reason);
  if (delay <= 0) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const onAbort = () => {
      clearTimeout(timer);
      signal.removeEventListener('abort', onAbort);
      reject(signal.reason);
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, delay);
    signal?.addEventListener('abort', onAbort, {once: true});
  });
}

export default async function pRetry(input, options = {}) {
  const {
    retries: suppliedRetries,
    minTimeout = 1000,
    factor = 2,
    maxTimeout = Infinity,
    onFailedAttempt = () => {},
    shouldRetry = () => true,
    signal
  } = options;
  const retries = suppliedRetries ?? 10;
  if (typeof retries !== 'number' || !(retries === Infinity || (Number.isInteger(retries) && retries >= 0))) {
    throw new TypeError('retries must be a nonnegative integer or Infinity');
  }

  let attemptNumber = 1;
  while (true) {
    if (signal?.aborted) throw signal.reason;
    try {
      return await input(attemptNumber);
    } catch (error) {
      if (error instanceof AbortError) throw error.originalError;
      if (signal?.aborted) throw signal.reason;
      const retriesConsumed = attemptNumber - 1;
      const retriesLeft = retries === Infinity ? Infinity : retries - retriesConsumed;
      const retryDelay = retriesLeft > 0 ? delayFor(attemptNumber, minTimeout, factor, maxTimeout) : 0;
      const context = {error, attemptNumber, retriesLeft, retriesConsumed, retryDelay};
      await onFailedAttempt(context);
      if (signal?.aborted) throw signal.reason;
      if (error instanceof TypeError || retriesLeft === 0) throw error;
      if (!await shouldRetry(context)) throw error;
      if (signal?.aborted) throw signal.reason;
      await wait(retryDelay, signal);
      attemptNumber++;
    }
  }
}

export function makeRetriable(fn, options) {
  return function (...args) {
    return pRetry(() => fn.apply(this, args), options);
  };
}
