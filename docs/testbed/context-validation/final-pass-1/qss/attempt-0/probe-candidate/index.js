const NUMBER_TEXT = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/;

function coerce(value) {
  if (value === 'true') return true;
  if (value === 'false') return false;
  if (NUMBER_TEXT.test(value)) {
    const number = Number(value);
    if (Number.isFinite(number)) return number;
  }
  return value;
}

/** Serialize flat values into a URI-encoded query string. */
export function encode(params, prefix = '') {
  const pairs = [];
  for (const key of Object.keys(params)) {
    const value = params[key];
    if (value === undefined) continue;
    const values = Array.isArray(value) ? value : [value];
    for (const item of values) {
      if (item === undefined) continue;
      pairs.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(item))}`);
    }
  }
  return prefix + pairs.join('&');
}

/** Parse simple query segments, decoding values and coercing scalar literals. */
export function decode(query) {
  const result = {};
  if (query === '') return result;
  for (const segment of query.split('&')) {
    const equals = segment.indexOf('=');
    const key = equals === -1 ? segment : segment.slice(0, equals);
    const encoded = equals === -1 ? '' : segment.slice(equals + 1);
    const value = coerce(decodeURIComponent(encoded));
    if (Object.prototype.hasOwnProperty.call(result, key)) {
      const previous = result[key];
      if (Array.isArray(previous)) previous.push(value);
      else result[key] = [previous, value];
    } else {
      Object.defineProperty(result, key, {
        value,
        enumerable: true,
        configurable: true,
        writable: true
      });
    }
  }
  return result;
}
