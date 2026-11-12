/**
 * Render a template by replacing {{ path }} expressions with values.
 * Missing and nullish values become empty strings; all other values use the
 * normal JavaScript String conversion.
 *
 * @param {string} template
 * @param {object|Array<unknown>} values
 * @returns {string}
 */
export default function templite(template, values) {
  return template.replace(/\{\{([^{}\r\n]*)\}\}/g, (_match, expression) => {
    const path = expression.trim();
    if (path === '') return '';

    let value = values;
    for (const segment of path.split('.')) {
      if (value == null) return '';
      value = value[segment];
    }

    return value == null ? '' : String(value);
  });
}
