/** Clone the supported acyclic values. Functions and primitives retain identity. */
export function klona(value) {
  if (value === null || typeof value !== 'object') return value;

  if (value instanceof Date) return new Date(value.getTime());
  if (value instanceof RegExp) {
    const result = new RegExp(value.source, value.flags);
    result.lastIndex = klona(value.lastIndex);
    return result;
  }
  if (value instanceof Map) {
    const result = new Map();
    for (const [key, entry] of value) result.set(klona(key), klona(entry));
    return result;
  }
  if (value instanceof Set) {
    const result = new Set();
    for (const entry of value) result.add(klona(entry));
    return result;
  }
  if (value instanceof ArrayBuffer) return value.slice(0);
  if (ArrayBuffer.isView(value)) return new value.constructor(value);

  const result = Array.isArray(value)
    ? new Array(value.length)
    : Object.create(Object.getPrototypeOf(value));
  for (const key of Object.keys(value)) {
    // Defining a data property avoids the legacy __proto__ setter.
    Object.defineProperty(result, key, {
      value: klona(value[key]), enumerable: true, writable: true, configurable: true
    });
  }
  return result;
}
