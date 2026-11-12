function validateConcurrency(value) {
  if (!(value === Infinity || (Number.isInteger(value) && value > 0))) {
    throw new TypeError('Expected concurrency to be a positive integer or Infinity');
  }
}

export default function pLimit(options) {
  let concurrency = typeof options === 'number' ? options : options?.concurrency;
  const rejectOnClear = typeof options === 'object' && options !== null && options.rejectOnClear === true;
  validateConcurrency(concurrency);

  let activeCount = 0;
  let queue = [];

  const drain = () => {
    while (activeCount < concurrency && queue.length > 0) {
      const task = queue.shift();
      activeCount++;
      Promise.resolve().then(() => task.fn(...task.args)).then(
        value => {
          activeCount--;
          drain();
          task.resolve(value);
        },
        error => {
          activeCount--;
          drain();
          task.reject(error);
        },
      );
    }
  };

  const limit = (fn, ...args) => new Promise((resolve, reject) => {
    queue.push({fn, args, resolve, reject});
    drain();
  });

  Object.defineProperties(limit, {
    activeCount: {get: () => activeCount},
    pendingCount: {get: () => queue.length},
    concurrency: {
      get: () => concurrency,
      set: value => {
        validateConcurrency(value);
        concurrency = value;
        queueMicrotask(drain);
      },
    },
    clearQueue: {value: () => {
      const removed = queue;
      queue = [];
      if (rejectOnClear) {
        for (const task of removed) {
          task.reject(new DOMException('The operation was aborted.', 'AbortError'));
        }
      }
    }},
    map: {value: (iterable, mapper) => Promise.all(Array.from(iterable, (value, index) => limit(mapper, value, index)))},
  });
  return limit;
}

export function limitFunction(fn, options) {
  const limit = pLimit(options);
  return (...args) => limit(fn, ...args);
}
