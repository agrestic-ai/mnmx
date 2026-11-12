const unsafe = new Set(['__proto__', 'constructor', 'prototype']);

function isIndex(segment) {
  if (typeof segment === 'number') {
    return Number.isInteger(segment) && segment >= 0;
  }
  return typeof segment === 'string' && /^(0|[1-9]\d*)$/.test(segment);
}

/** Set a value at a dotted or array path, creating containers as needed. */
export function dset(object, path, value) {
  const segments = Array.isArray(path) ? path : path.split('.');
  let current = object;

  for (let i = 0; i < segments.length; i++) {
    const key = segments[i];
    if (unsafe.has(String(key)) || current === Object.prototype) return;

    if (i === segments.length - 1) {
      current[key] = value;
      return;
    }

    // Only reuse own containers: inherited state belongs to the prototype.
    const existing = Object.hasOwn(current, key) ? current[key] : undefined;
    if (existing === null || typeof existing !== 'object') {
      current[key] = isIndex(segments[i + 1]) ? [] : {};
    }
    current = current[key];
  }
}
