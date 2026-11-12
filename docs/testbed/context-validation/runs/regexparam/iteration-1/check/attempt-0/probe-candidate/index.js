/** Compile the supported slash-separated route grammar. */
export function parse(input, loose = false) {
  if (input instanceof RegExp) return { keys: false, pattern: input };

  const keys = [];
  let source = '^';
  const segments = input.split('/');
  // A leading slash is represented by the separators added below.
  if (segments[0] === '') segments.shift();
  for (const segment of segments) {
    if (!segment) continue;
    if (segment[0] === '*') {
      keys.push('*');
      source += segment[1] === '?' ? '(?:/(.*))?' : '/(.*)';
    } else if (segment[0] === ':') {
      const match = /^:([^?.]+)(\?)?(.*)$/.exec(segment);
      const [, key, optional, suffix] = match;
      keys.push(key);
      const tail = suffix.replace(/\./g, '\\.');
      const capture = suffix ? '([^/]+?)' : '([^/]+)';
      source += optional ? `(?:/${capture}${tail})?` : `/${capture}${tail}`;
    } else {
      source += '/' + segment;
    }
  }
  source += loose ? '(?=$|/)' : '/?$';
  return { keys, pattern: new RegExp(source, 'i') };
}

/** Substitute values into a route without encoding them. */
export function inject(route, values) {
  return route.split('/').map(segment => {
    if (segment[0] === '*') {
      const value = values['*'];
      return value ? String(value) : null;
    }
    if (segment[0] === ':') {
      const match = /^:([^?.]+)(\?)?(.*)$/.exec(segment);
      const [, key, optional, suffix] = match;
      const value = values[key];
      if (value) return String(value) + suffix;
      return optional ? null : ':' + key + suffix;
    }
    return segment;
  }).filter(segment => segment !== null).join('/');
}
