/** Clone the supported acyclic values, preserving function identity. */
export function klona(value) {
  if (value === null || typeof value !== 'object') return value;

  let copy;
  if (Array.isArray(value)) {
    copy = new Array(value.length);
  } else if (value instanceof Date) {
    copy = new Date(value.getTime());
  } else if (value instanceof RegExp) {
    copy = new RegExp(value.source, value.flags);
    copy.lastIndex = value.lastIndex;
  } else if (value instanceof Map) {
    copy = new Map();
    for (const [key, item] of value) copy.set(klona(key), klona(item));
  } else if (value instanceof Set) {
    copy = new Set();
    for (const item of value) copy.add(klona(item));
  } else if (value instanceof ArrayBuffer) {
    copy = value.slice(0);
  } else if (ArrayBuffer.isView(value)) {
    // Typed arrays can cover just a portion of their buffer. Copy the buffer
    // and retain the view's offset and length, including for BigInt arrays.
    copy = new value.constructor(value.buffer.slice(0), value.byteOffset, value.length);
  } else {
    copy = Object.create(Object.getPrototypeOf(value));
  }

  // Defining data properties avoids invoking the legacy __proto__ setter.
  // Only enumerable string keys are within the supported property scope.
  for (const key of Object.keys(value)) {
    Object.defineProperty(copy, key, {
      value: klona(value[key]), writable: true, enumerable: true, configurable: true
    });
  }
  return copy;
}
