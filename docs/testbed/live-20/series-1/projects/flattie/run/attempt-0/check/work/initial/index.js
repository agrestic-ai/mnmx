export function flattie(input, glue = '.', keepNullish = false) {
  const result = {};
  glue = glue || '.';
  if (input === null || typeof input !== 'object') return result;
  function visit(value, prefix) {
    if (value !== null && typeof value === 'object') {
      const keys = Array.isArray(value) ? Array.from({length:value.length}, (_,i) => String(i)) : Object.keys(value);
      for (const key of keys) visit(value[key], prefix ? prefix + glue + key : key);
    } else if (value != null || keepNullish) {
      Object.defineProperty(result,prefix,{value,writable:true,enumerable:true,configurable:true});
    }
  }
  visit(input, '');
  return result;
}
