/** Flatten an acyclic object or array into a new object of leaf paths. */
export function flattie(input, glue = '.', keepNullish = false) {
  const result = {};
  if (input === null || (typeof input !== 'object')) return result;

  const separator = glue === undefined || glue === '' ? '.' : String(glue);
  const isContainer = value => value !== null && typeof value === 'object';

  function visit(container, prefix) {
    const isArray = Array.isArray(container);
    if (isArray) {
      for (let i = 0; i < container.length; i += 1) {
        const key = String(i);
        const path = prefix ? `${prefix}${separator}${key}` : key;
        if (!Object.prototype.hasOwnProperty.call(container, i)) {
          if (keepNullish) result[path] = undefined;
          continue;
        }
        add(container[i], path);
      }
      return;
    }

    for (const key of Object.keys(container)) {
      const path = prefix ? `${prefix}${separator}${key}` : key;
      add(container[key], path);
    }
  }

  function add(value, path) {
    if (value === null || value === undefined) {
      if (keepNullish) result[path] = value;
    } else if (isContainer(value)) {
      // An empty object or array has no leaf paths.
      visit(value, path);
    } else {
      result[path] = value;
    }
  }

  visit(input, '');
  return result;
}
