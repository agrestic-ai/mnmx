function collect(input, terms) {
  if (!input) return;

  if (typeof input === 'string') {
    terms.push(input);
    return;
  }

  if (typeof input === 'number') {
    if (input !== 0) terms.push(String(input));
    return;
  }

  if (Array.isArray(input)) {
    for (const item of input) collect(item, terms);
    return;
  }

  if (typeof input === 'object') {
    for (const key of Object.keys(input)) {
      if (input[key]) terms.push(key);
    }
  }
}

export function clsx(...inputs) {
  const terms = [];
  for (const input of inputs) collect(input, terms);
  return terms.join(' ');
}

export default clsx;
