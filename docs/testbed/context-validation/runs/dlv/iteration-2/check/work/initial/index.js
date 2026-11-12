/** Read a value at a dotted path or an array of path segments. */
export default function dlv(object, path, defaultValue) {
  const segments = Array.isArray(path) ? path : path.split('.');
  if (segments.length === 0) return object;

  let value = object;
  for (const segment of segments) {
    if (value == null) return defaultValue;
    value = value[segment];
  }
  return value === undefined ? defaultValue : value;
}
