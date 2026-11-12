/** Flatten own enumerable string-keyed values into a new object. */
export function flattie(input, glue = '.', keepNullish = false) {
  const result = {};
  if (input === null || typeof input !== 'object') return result;
  const separator = glue || '.';

  function visit(value, path) {
    if (value === null || value === undefined) {
      if (keepNullish) put(path, value);
    } else if (typeof value === 'object') {
      if (Array.isArray(value)) {
        // Visiting each index also makes sparse slots observable when requested.
        for (let i = 0; i < value.length; i++) {
          const key = String(i);
          const childPath = path ? path + separator + key : key;
          if (Object.hasOwn(value, key)) visit(value[i], childPath);
          else if (keepNullish) put(childPath, undefined);
        }
        // Arrays may also have ordinary enumerable string properties.
        for (const key of Object.keys(value)) {
          const index = Number(key);
          if (Number.isInteger(index) && index >= 0 && index < value.length && String(index) === key) continue;
          visit(value[key], path ? path + separator + key : key);
        }
      } else {
        for (const key of Object.keys(value)) {
          visit(value[key], path ? path + separator + key : key);
        }
      }
    } else {
      put(path, value);
    }
  }

  function put(key, value) {
    Object.defineProperty(result, key, { value, enumerable: true, writable: true, configurable: true });
  }

  visit(input, '');
  return result;
}
