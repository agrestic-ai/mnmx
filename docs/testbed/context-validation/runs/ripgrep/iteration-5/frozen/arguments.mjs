const options = new Map([
  ['i', 'ignore-case'], ['v', 'invert-match'], ['w', 'word-regexp'],
  ['x', 'line-regexp'], ['F', 'fixed-strings'], ['n', 'line-number'],
  ['c', 'count'], ['l', 'files-with-matches'], ['H', 'with-filename'],
  ['I', 'no-filename'], ['o', 'only-matching'], ['q', 'quiet'], ['a', 'text'],
  ['e', 'regexp'], ['g', 'glob'], ['A', 'after-context'],
  ['B', 'before-context'], ['C', 'context'],
])
const valueOptions = new Set([
  'regexp', 'glob', 'before-context', 'after-context', 'context', 'color', 'sort',
])
const switches = new Set([
  ...[...options.values()].filter((option) => !valueOptions.has(option)),
  'files-without-match', 'hidden', 'no-ignore', 'no-ignore-global',
  'no-ignore-parent', 'no-config', 'no-heading', 'no-mmap',
])

export function parseArguments(args) {
  const result = { flags: new Set(), patterns: [], globs: [], paths: [] }
  const positional = []
  let parseOptions = true
  let mode = 'lines'

  function setOption(option, value) {
    switch (option) {
      case 'regexp': result.patterns.push(value); break
      case 'glob': result.globs.push(value); break
      case 'with-filename': result.filename = true; break
      case 'no-filename': result.filename = false; break
      case 'count': mode = 'count'; break
      case 'files-with-matches': mode = 'files-with'; break
      case 'files-without-match': mode = 'files-without'; break
      case 'before-context':
      case 'after-context':
      case 'context':
        if (!/^\d+$/.test(value) || !Number.isSafeInteger(Number(value))) {
          throw new Error(`--${option} expects a nonnegative integer`)
        }
        result[option] = Number(value)
        break
      case 'sort':
        if (value !== 'path') throw new Error(`unsupported sort order: ${value}`)
        result.flags.add(option)
        break
      case 'color':
        if (value !== 'never') throw new Error(`unsupported color mode: ${value}`)
        break
      default: result.flags.add(option)
    }
  }

  for (let index = 0; index < args.length; index++) {
    const arg = args[index]
    if (!parseOptions || arg === '-' || !arg.startsWith('-')) {
      positional.push(arg)
      continue
    }
    if (arg === '--') {
      parseOptions = false
      continue
    }
    if (arg.startsWith('--')) {
      const equals = arg.indexOf('=')
      const option = arg.slice(2, equals === -1 ? undefined : equals)
      if (valueOptions.has(option)) {
        const value = equals === -1 ? args[++index] : arg.slice(equals + 1)
        if (value === undefined) throw new Error(`--${option} requires a value`)
        setOption(option, value)
      } else if (switches.has(option) && equals === -1) {
        setOption(option)
      } else {
        throw new Error(`unknown option: ${arg}`)
      }
      continue
    }
    for (let offset = 1; offset < arg.length; offset++) {
      const short = arg[offset]
      const option = options.get(short)
      if (!option) throw new Error(`unknown option: -${short}`)
      if (valueOptions.has(option)) {
        const value = arg.slice(offset + 1) || args[++index]
        if (value === undefined) throw new Error(`-${short} requires a value`)
        setOption(option, value)
        break
      }
      setOption(option)
    }
  }
  if (result.patterns.length === 0) {
    if (positional.length === 0) throw new Error('a search pattern is required')
    result.patterns.push(positional.shift())
  }
  result.paths = positional
  result.before = result['before-context'] ?? result.context ?? 0
  result.after = result['after-context'] ?? result.context ?? 0
  result.mode = mode
  return result
}
