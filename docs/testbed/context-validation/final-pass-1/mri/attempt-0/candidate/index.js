/** Parse command-line tokens into positional arguments and named options. */
export default function mri(args = [], options = {}) {
  const result = { _: [] };
  const aliases = new Map();
  const known = new Set();
  const stringKeys = new Set();
  const booleanKeys = new Set();
  const defaults = options.default || {};
  const list = value => value == null ? [] : Array.isArray(value) ? value : [value];

  // Treat each alias declaration as an equivalence class, including overlapping ones.
  for (const [key, values] of Object.entries(options.alias || {})) {
    const group = new Set([key, ...list(values)]);
    for (const name of [...group]) {
      for (const member of aliases.get(name) || []) group.add(member);
    }
    for (const name of group) aliases.set(name, group);
  }
  const groupFor = key => aliases.get(key) || new Set([key]);
  function mark(set, key) {
    for (const member of groupFor(key)) { set.add(member); known.add(member); }
  }
  for (const key of aliases.keys()) known.add(key);
  for (const key of list(options.string)) mark(stringKeys, key);
  for (const key of list(options.boolean)) mark(booleanKeys, key);
  for (const [key, value] of Object.entries(defaults)) {
    for (const member of groupFor(key)) known.add(member);
    if (typeof value === 'string') mark(stringKeys, key);
    if (typeof value === 'boolean') mark(booleanKeys, key);
  }
  function coerce(value, key) {
    if (typeof value !== 'string' || stringKeys.has(key)) return value;
    if (booleanKeys.has(key)) return value === 'false' ? false : value === 'true' ? true : Boolean(value);
    if (value.trim() !== '' && Number.isFinite(Number(value))) return Number(value);
    return value;
  }
  function set(key, value) {
    value = coerce(value, key);
    for (const member of groupFor(key)) {
      if (!Object.hasOwn(result, member)) result[member] = value;
      else if (Array.isArray(result[member])) result[member].push(value);
      else result[member] = [result[member], value];
    }
  }
  function unknown(key, spelling) {
    return typeof options.unknown === 'function' && !known.has(key)
      ? { stopped: true, value: options.unknown(spelling) }
      : null;
  }
  const isOption = token => token.length > 1 && token[0] === '-' && token !== '-';
  for (let i = 0; i < args.length; i++) {
    const token = args[i];
    if (token === '--') { result._.push(...args.slice(i + 1)); break; }
    if (!isOption(token)) { result._.push(token); continue; }
    const long = token.startsWith('--');
    let body = token.slice(long ? 2 : 1);
    const eq = body.indexOf('=');
    let assigned = eq >= 0 ? body.slice(eq + 1) : undefined;
    if (eq >= 0) body = body.slice(0, eq);
    let negated = long && body.startsWith('no-');
    if (negated) body = body.slice(3);
    const keys = long ? [body] : [...body];
    for (let j = 0; j < keys.length; j++) {
      const key = keys[j];
      const spelling = token;
      const stopped = unknown(key, spelling);
      if (stopped) return stopped.value;
      const last = j === keys.length - 1;
      let value;
      if (negated) value = false;
      else if (!last) value = stringKeys.has(key) ? '' : true;
      else if (assigned !== undefined) {
        if (booleanKeys.has(key) && assigned !== 'true' && assigned !== 'false') {
          value = true;
          result._.push(assigned);
        } else value = assigned;
      }
      else if (i + 1 < args.length && !isOption(args[i + 1])) {
        const next = args[++i];
        if (booleanKeys.has(key) && next !== 'true' && next !== 'false') {
          value = true;
          result._.push(next);
        } else value = next;
      } else value = stringKeys.has(key) ? '' : true;
      set(key, value);
    }
  }
  for (const [key, value] of Object.entries(defaults)) {
    if (!Object.hasOwn(result, key)) set(key, value);
  }
  return result;
}
