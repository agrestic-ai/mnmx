export class TimeoutError extends Error {
  constructor(message) {
    super(message);
    this.name = 'TimeoutError';
  }
}

export default function pTimeout(input, options = {}) {
  const {milliseconds, fallback, message, signal, customTimers = globalThis} = options;
  let timer;
  let timerActive = false;
  let settled = false;
  let onAbort;

  const clear = () => {
    if (timerActive) {
      timerActive = false;
      customTimers.clearTimeout(timer);
    }
  };
  const cleanup = () => {
    clear();
    if (signal && onAbort) signal.removeEventListener('abort', onAbort);
  };

  const result = new Promise((resolve, reject) => {
    const finish = (settle, value) => {
      if (settled) return;
      settled = true;
      cleanup();
      settle(value);
    };

    // Attach rejection handling even when another outcome has already won.
    Promise.resolve(input).then(
      value => finish(resolve, value),
      error => finish(reject, error),
    );

    if (typeof milliseconds !== 'number' || Number.isNaN(milliseconds) || milliseconds <= 0) {
      finish(reject, new TypeError('Expected milliseconds to be a positive number'));
      return;
    }

    if (signal) {
      onAbort = () => finish(reject, signal.reason);
      if (signal.aborted) {
        onAbort();
        return;
      }
      signal.addEventListener('abort', onAbort, {once: true});
    }

    if (milliseconds === Infinity) return;
    timerActive = true;
    timer = customTimers.setTimeout(() => {
      if (settled || !timerActive) return;
      settled = true;
      cleanup();
      try {
        if (typeof input?.cancel === 'function') input.cancel();
        if (typeof fallback === 'function') {
          resolve(fallback());
        } else if (message === false) {
          resolve(undefined);
        } else {
          reject(message instanceof Error ? message : new TimeoutError(message ?? `Promise timed out after ${milliseconds} milliseconds`));
        }
      } catch (error) {
        reject(error);
      }
    }, milliseconds);
  });
  result.clear = clear;
  return result;
}
