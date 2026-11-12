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
  let finished = false;
  let abortHandler;

  const clear = () => {
    if (timerActive) {
      timerActive = false;
      customTimers.clearTimeout(timer);
    }
  };

  const result = new Promise((resolve, reject) => {
    const cleanup = () => {
      clear();
      if (signal && abortHandler) signal.removeEventListener('abort', abortHandler);
    };
    const settle = (callback, value) => {
      if (finished) return;
      finished = true;
      cleanup();
      callback(value);
    };

    if (typeof milliseconds !== 'number' || Number.isNaN(milliseconds) || milliseconds <= 0) {
      settle(reject, new TypeError('Expected `milliseconds` to be a positive number'));
      return;
    }
    if (signal?.aborted) {
      settle(reject, signal.reason);
      return;
    }
    if (signal) {
      abortHandler = () => settle(reject, signal.reason);
      signal.addEventListener('abort', abortHandler, {once: true});
    }
    if (milliseconds !== Infinity) {
      timerActive = true;
      timer = customTimers.setTimeout(() => {
        if (finished) return;
        finished = true;
        cleanup();
        try {
          if (typeof input?.cancel === 'function') input.cancel();
          if (typeof fallback === 'function') resolve(fallback());
          else if (message === false) resolve(undefined);
          else reject(message instanceof Error ? message : new TimeoutError(message ?? `Promise timed out after ${milliseconds} milliseconds`));
        } catch (error) {
          reject(error);
        }
      }, milliseconds);
    }
    Promise.resolve(input).then(
      value => settle(resolve, value),
      error => settle(reject, error),
    );
  });
  result.clear = clear;
  return result;
}
