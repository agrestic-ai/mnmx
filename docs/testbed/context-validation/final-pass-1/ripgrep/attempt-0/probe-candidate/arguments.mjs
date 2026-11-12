const flags = new Map(Object.entries({
  'ignore-case': 'i',
  'invert-match': 'v',
  'word-regexp': 'w',
  'line-regexp': 'x',
  'fixed-strings': 'F',
  'line-number': 'n',
  'count': 'c',
  'files-with-matches': 'l',
  'files-without-match': 'filesWithoutMatch',
  'with-filename': 'H',
  'no-filename': 'I',
  'only-matching': 'o',
  'hidden': 'hidden',
  'no-ignore': 'noIgnore',
  'no-ignore-parent': 'noIgnoreParent',
  'text': 'a',
  'quiet': 'q',
  'no-heading': 'noop',
  'no-config': 'noop',
  'no-ignore-global': 'noop',
  'no-mmap': 'noop',
  'help': 'help',
  'version': 'version',
}));

const values = new Map(Object.entries({
  'regexp': 'e',
  'glob': 'g',
  'after-context': 'A',
  'before-context': 'B',
  'context': 'C',
  'color': 'color',
  'sort': 'sort',
}));

const shortFlags = new Set('ivwxFnclHIoaqhV');
const shortValues = new Set('egABC');

export function parseArguments(argv) {
  const options = { patterns: [], globs: [], mode: 'lines' };
  const positionals = [];
  let optionsEnded = false;

  function apply(flag, value) {
    switch (flag) {
      case 'e': options.patterns.push(value); break;
      case 'g': options.globs.push(value); break;
      case 'c': options.mode = 'count'; break;
      case 'l': options.mode = 'withMatch'; break;
      case 'filesWithoutMatch': options.mode = 'withoutMatch'; break;
      case 'H': options.filename = true; break;
      case 'I': options.filename = false; break;
      case 'h': options.help = true; break;
      case 'V': options.version = true; break;
      case 'A':
      case 'B':
      case 'C':
        if (!/^\d+$/.test(value) || !Number.isSafeInteger(Number(value))) {
          throw new Error(`-${flag} expects a nonnegative context count`);
        }
        options[flag] = Number(value);
        break;
      case 'color':
        if (value !== 'never') throw new Error(`unsupported --color value: ${value}`);
        break;
      case 'sort':
        if (value !== 'path') throw new Error(`unsupported --sort value: ${value}`);
        options.sort = true;
        break;
      case 'noop': break;
      default: options[flag] = true;
    }
  }

  for (let index = 0; index < argv.length; index++) {
    const argument = argv[index];
    if (optionsEnded || argument === '-' || !argument.startsWith('-')) {
      positionals.push(argument);
      continue;
    }
    if (argument === '--') {
      optionsEnded = true;
      continue;
    }
    if (argument.startsWith('--')) {
      const equals = argument.indexOf('=');
      const name = argument.slice(2, equals < 0 ? undefined : equals);
      if (values.has(name)) {
        const value = equals < 0 ? argv[++index] : argument.slice(equals + 1);
        if (value === undefined) throw new Error(`--${name} requires a value`);
        apply(values.get(name), value);
      } else if (flags.has(name) && equals < 0) {
        apply(flags.get(name));
      } else {
        throw new Error(`unknown option: ${argument}`);
      }
      continue;
    }

    for (let offset = 1; offset < argument.length; offset++) {
      const flag = argument[offset];
      if (shortValues.has(flag)) {
        const attached = argument.slice(offset + 1);
        const value = attached ? attached.replace(/^=/, '') : argv[++index];
        if (value === undefined) throw new Error(`-${flag} requires a value`);
        apply(flag, value);
        break;
      }
      if (!shortFlags.has(flag)) throw new Error(`unknown option: -${flag}`);
      apply(flag);
    }
  }

  if (!options.patterns.length && positionals.length) options.patterns.push(positionals.shift());
  if (!options.patterns.length && !options.help && !options.version) {
    throw new Error('a search pattern is required');
  }
  options.paths = positionals;
  options.before = options.B ?? options.C ?? 0;
  options.after = options.A ?? options.C ?? 0;
  return options;
}
