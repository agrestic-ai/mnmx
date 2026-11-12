/** Safely read a nested value using a dotted path or literal path segments. */
export default function dlv(object, path, defaultValue) {
  if (path === undefined) {
    throw new TypeError('path must be a string or an array of string/number segments');
  }

  let segments;
  if (typeof path === 'string') {
    segments = path.split('.');
  } else if (Array.isArray(path)) {
    segments = path;
    for (const segment of segments) {
      if (typeof segment !== 'string' && typeof segment !== 'number') {
        throw new TypeError('path array segments must be strings or numbers');
      }
    }
  } else {
    throw new TypeError('path must be a string or an array of string/number segments');
  }

  let value = object;
  for (const segment of segments) {
    if (value === null || value === undefined) return defaultValue;
    value = value[segment];
  }
  return value === undefined ? defaultValue : value;
}
