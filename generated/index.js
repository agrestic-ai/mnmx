/**
 * Build a space-delimited class string from truthy enumerable property values.
 * A for...in loop intentionally includes inherited enumerable string keys and
 * follows JavaScript's property enumeration order.
 */
export default function objstr(input) {
  if (input == null || typeof input !== 'object' && typeof input !== 'function') {
    return '';
  }

  const classes = [];
  for (const key in input) {
    if (input[key]) classes.push(key);
  }
  return classes.join(' ');
}
