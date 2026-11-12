const unsafe = new Set(['__proto__', 'constructor', 'prototype']);
const isIndex = key => typeof key === 'number' ? Number.isInteger(key) && key >= 0 : /^(0|[1-9]\d*)$/.test(key);
export function dset(object, path, value) {
  const parts = Array.isArray(path) ? path : path.split('.');
  let current = object;
  for (let i = 0; i < parts.length; i++) {
    const key = parts[i];
    if (unsafe.has(String(key))) return;
    if (i === parts.length - 1) { current[key] = value; return; }
    const next = current[key];
    if (next === null || (typeof next !== 'object' && typeof next !== 'function')) current[key] = isIndex(parts[i + 1]) ? [] : {};
    current = current[key];
  }
}
