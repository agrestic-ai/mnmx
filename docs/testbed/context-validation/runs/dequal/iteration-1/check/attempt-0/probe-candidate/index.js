/** Compare supported acyclic values recursively, without modifying either input. */
export function dequal(a, b) {
  if (a === b) return true;
  if (typeof a === 'number' && typeof b === 'number' && Number.isNaN(a) && Number.isNaN(b)) return true;
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') return false;

  const kind = Object.prototype.toString.call(a);
  if (kind !== Object.prototype.toString.call(b)) return false;

  switch (kind) {
    case '[object Array]':
      if (a.length !== b.length) return false;
      for (let i = 0; i < a.length; i++) if (!dequal(a[i], b[i])) return false;
      return true;
    case '[object Date]':
      return a.getTime() === b.getTime();
    case '[object RegExp]':
      return a.source === b.source && a.flags === b.flags;
    case '[object Set]': {
      if (a.size !== b.size) return false;
      const remaining = [...b];
      for (const value of a) {
        const index = remaining.findIndex(candidate => dequal(value, candidate));
        if (index < 0) return false;
        remaining.splice(index, 1);
      }
      return true;
    }
    case '[object Map]': {
      if (a.size !== b.size) return false;
      const remaining = [...b];
      for (const [key, value] of a) {
        const index = remaining.findIndex(([otherKey, otherValue]) => dequal(key, otherKey) && dequal(value, otherValue));
        if (index < 0) return false;
        remaining.splice(index, 1);
      }
      return true;
    }
    case '[object ArrayBuffer]':
      return equalBytes(new Uint8Array(a), new Uint8Array(b));
    case '[object Uint8Array]':
      return equalBytes(a, b);
    case '[object DataView]':
      return equalBytes(new Uint8Array(a.buffer, a.byteOffset, a.byteLength), new Uint8Array(b.buffer, b.byteOffset, b.byteLength));
    case '[object Object]': {
      const keys = Object.keys(a);
      if (keys.length !== Object.keys(b).length) return false;
      for (const key of keys) {
        if (!Object.prototype.hasOwnProperty.call(b, key) || !dequal(a[key], b[key])) return false;
      }
      return true;
    }
    default:
      return false;
  }
}

function equalBytes(a, b) {
  if (a.byteLength !== b.byteLength) return false;
  for (let i = 0; i < a.byteLength; i++) if (a[i] !== b[i]) return false;
  return true;
}
