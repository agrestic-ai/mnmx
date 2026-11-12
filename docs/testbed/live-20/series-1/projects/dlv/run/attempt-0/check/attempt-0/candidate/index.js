export default function dlv(object, path, defaultValue) {
  if (path === undefined) throw new TypeError('path is required');
  const segments = Array.isArray(path) ? path : path.split('.');
  let value = object;
  for (const segment of segments) {
    if (value == null) return defaultValue;
    value = value[segment];
  }
  return value === undefined ? defaultValue : value;
}
