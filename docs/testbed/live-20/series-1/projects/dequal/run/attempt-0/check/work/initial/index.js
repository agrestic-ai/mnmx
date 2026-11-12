export function dequal(a,b) {
  if (a === b) return true;
  if (typeof a === 'number' && typeof b === 'number' && Number.isNaN(a) && Number.isNaN(b)) return true;
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') return false;
  const tag = Object.prototype.toString.call(a);
  if (tag !== Object.prototype.toString.call(b)) return false;
  if (tag === '[object Date]') return a.getTime() === b.getTime();
  if (tag === '[object RegExp]') return a.source === b.source && a.flags === b.flags;
  if (tag === '[object ArrayBuffer]' || tag === '[object Uint8Array]' || tag === '[object DataView]') {
    const x = tag === '[object ArrayBuffer]' ? new Uint8Array(a) : new Uint8Array(a.buffer,a.byteOffset,a.byteLength);
    const y = tag === '[object ArrayBuffer]' ? new Uint8Array(b) : new Uint8Array(b.buffer,b.byteOffset,b.byteLength);
    return x.length === y.length && x.every((v,i) => v === y[i]);
  }
  if (tag === '[object Set]' || tag === '[object Map]') {
    if (a.size !== b.size) return false;
    const remaining = [...b];
    for (const item of a) {
      const index = remaining.findIndex(other => tag === '[object Map]' ? dequal(item[0],other[0]) && dequal(item[1],other[1]) : dequal(item,other));
      if (index < 0) return false;
      remaining.splice(index,1);
    }
    return true;
  }
  if (Array.isArray(a) && a.length !== b.length) return false;
  const ak = Object.keys(a), bk = Object.keys(b);
  return ak.length === bk.length && ak.every(key => Object.hasOwn(b,key) && dequal(a[key],b[key]));
}
