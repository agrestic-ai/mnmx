export function klona(value) {
  if (value === null || typeof value !== 'object') return value;
  if (value instanceof Date) return new Date(value.getTime());
  if (value instanceof RegExp) { const result = new RegExp(value.source, value.flags); result.lastIndex = value.lastIndex; return result; }
  if (value instanceof Map) return new Map(Array.from(value, ([key, item]) => [klona(key), klona(item)]));
  if (value instanceof Set) return new Set(Array.from(value, klona));
  if (value instanceof ArrayBuffer) return value.slice(0);
  if (ArrayBuffer.isView(value)) return new value.constructor(value);
  const result = Array.isArray(value) ? new Array(value.length) : {};
  for (const key of Object.keys(value)) Object.defineProperty(result, key, {value: klona(value[key]), enumerable: true, writable: true, configurable: true});
  return result;
}
