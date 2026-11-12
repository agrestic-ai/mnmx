export function flattie(input, glue = '.', keepNullish = false) {
  const result = {};
  if (input === null || typeof input !== 'object') return result;
  glue = glue || '.';
  function walk(value, prefix) {
    if (Array.isArray(value)) {
      for (let i = 0; i < value.length; i++) {
        if (i in value || keepNullish) visit(value[i], prefix, String(i));
      }
      for (const key of Object.keys(value)) {
        if (!/^(0|[1-9]\d*)$/.test(key) || Number(key) >= value.length) visit(value[key], prefix, key);
      }
    } else {
      for (const key of Object.keys(value)) visit(value[key], prefix, key);
    }
  }
  function visit(value, prefix, key) {
    const path = prefix ? prefix + glue + key : key;
    if (value === null || value === undefined) {
      if (keepNullish) Object.defineProperty(result, path, { value, enumerable:true, writable:true, configurable:true });
    } else if (typeof value === 'object') walk(value, path);
    else Object.defineProperty(result, path, { value, enumerable:true, writable:true, configurable:true });
  }
  walk(input, '');
  return result;
}
