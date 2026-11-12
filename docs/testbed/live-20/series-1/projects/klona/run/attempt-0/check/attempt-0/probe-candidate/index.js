export function klona(value) {
  if (value === null || typeof value !== 'object') return value;
  if (value instanceof Date) return new Date(value.getTime());
  if (value instanceof RegExp) { const copy = new RegExp(value.source, value.flags); copy.lastIndex = value.lastIndex; return copy; }
  if (value instanceof Map) return new Map([...value].map(([k,v]) => [klona(k),klona(v)]));
  if (value instanceof Set) return new Set([...value].map(klona));
  if (value instanceof ArrayBuffer) return value.slice(0);
  if (ArrayBuffer.isView(value)) return new value.constructor(value);
  const result = Array.isArray(value) ? new Array(value.length) : {};
  for (const key of Object.keys(value)) Object.defineProperty(result,key,{value:klona(value[key]),writable:true,enumerable:true,configurable:true});
  return result;
}
