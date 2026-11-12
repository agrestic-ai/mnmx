const switches = new Map([
  ['i', 'ignoreCase'], ['v', 'invert'], ['w', 'word'], ['x', 'wholeLine'],
  ['F', 'fixed'], ['n', 'lineNumber'], ['c', 'count'], ['l', 'filesWith'],
  ['H', 'withFilename'], ['I', 'noFilename'], ['o', 'onlyMatching'],
  ['a', 'text'], ['q', 'quiet'],
]);

const values = new Map([
  ['e', 'pattern'], ['g', 'glob'], ['A', 'after'], ['B', 'before'], ['C', 'context'],
]);

const longOptions = new Map([
  ['ignore-case', 'i'], ['invert-match', 'v'], ['word-regexp', 'w'],
  ['line-regexp', 'x'], ['fixed-strings', 'F'], ['line-number', 'n'],
  ['count', 'c'], ['files-with-matches', 'l'], ['with-filename', 'H'],
  ['no-filename', 'I'], ['only-matching', 'o'], ['text', 'a'], ['quiet', 'q'],
  ['regexp', 'e'], ['glob', 'g'], ['after-context', 'A'], ['before-context', 'B'],
  ['context', 'C'],
]);

const longSwitches = new Map([
  ['files-without-match', 'filesWithout'], ['hidden', 'hidden'],
  ['no-ignore', 'noIgnore'], ['no-ignore-parent', 'noIgnoreParent'],
  ['no-heading', null], ['no-config', null], ['no-ignore-global', null], ['no-mmap', null],
]);

function contextLength(value, option) {
  if (!/^\d+$/.test(value)) throw new Error(`${option} expects a nonnegative integer`);
  const number = BigInt(value);
  if (number > 18446744073709551615n) throw new Error(`${option} value is out of range`);
  return Math.min(Number(number), Number.MAX_SAFE_INTEGER);
}

export function parseOptions(args) {
  const options = { patterns: [], globs: [], paths: [], mode: 'lines' };
  const positionals = [];
  let positionalOnly = false;
  let index = 0;

  function setSwitch(name) {
    switch (name) {
      case 'withFilename': options.filename = true; break;
      case 'noFilename': options.filename = false; break;
      case 'count':
      case 'filesWith':
      case 'filesWithout': options.mode = name; break;
      default: if (name) options[name] = true;
    }
  }

  function setValue(name, attached, option) {
    const value = attached ?? args[++index];
    if (value === undefined) throw new Error(`missing value for ${option}`);
    switch (name) {
      case 'pattern': options.patterns.push(value); break;
      case 'glob': options.globs.push(value); break;
      case 'before':
      case 'after':
      case 'context': options[name] = contextLength(value, option); break;
      case 'sort':
        if (value !== 'path') throw new Error('only --sort path is supported');
        options.sort = true;
        break;
      case 'color':
        if (value !== 'never') throw new Error('only --color never is supported');
        break;
    }
  }

  while (index < args.length) {
    const arg = args[index];
    if (positionalOnly || arg === '-' || !arg.startsWith('-')) {
      positionals.push(arg);
    } else if (arg === '--') {
      positionalOnly = true;
    } else if (arg.startsWith('--')) {
      const equals = arg.indexOf('=');
      const key = arg.slice(2, equals < 0 ? undefined : equals);
      const attached = equals < 0 ? undefined : arg.slice(equals + 1);
      const short = longOptions.get(key);
      if (key === 'sort' || key === 'color') {
        setValue(key, attached, `--${key}`);
      } else if (values.has(short)) {
        setValue(values.get(short), attached, `--${key}`);
      } else if (longSwitches.has(key) || switches.has(short)) {
        if (attached !== undefined) throw new Error(`unexpected value for --${key}`);
        setSwitch(longSwitches.has(key) ? longSwitches.get(key) : switches.get(short));
      } else {
        throw new Error(`unknown option --${key}`);
      }
    } else {
      for (let offset = 1; offset < arg.length; offset++) {
        const short = arg[offset];
        if (switches.has(short)) {
          setSwitch(switches.get(short));
        } else if (values.has(short)) {
          const rest = arg.slice(offset + 1);
          setValue(values.get(short), rest ? rest.replace(/^=/, '') : undefined, `-${short}`);
          break;
        } else {
          throw new Error(`unknown option -${short}`);
        }
      }
    }
    index++;
  }

  if (options.patterns.length === 0) {
    if (positionals.length === 0) throw new Error('a search pattern is required');
    options.patterns.push(positionals.shift());
  }
  options.paths = positionals;
  options.before ??= options.context ?? 0;
  options.after ??= options.context ?? 0;
  return options;
}
