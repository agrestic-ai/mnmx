export function clsx(...inputs) {
  const terms = [];
  function add(value) {
    if (!value) return;
    if (typeof value === 'string' || typeof value === 'number') terms.push(String(value));
    else if (Array.isArray(value)) value.forEach(add);
    else if (typeof value === 'object') for (const key in value) if (value[key]) terms.push(key);
  }
  inputs.forEach(add);
  return terms.join(' ');
}
export default clsx;
