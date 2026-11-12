const WORD = String.raw`[\p{Alphabetic}\p{M}\p{Nd}\p{Pc}\u200c\u200d]`
const SPACE = String.raw`\p{White_Space}`
const DIGIT = String.raw`\p{Nd}`
const END = String.raw`(?![\s\S])`
const WORD_BOUNDARY = `(?:(?<!${WORD})(?=${WORD})|(?<=${WORD})(?!${WORD}))`
const NOT_WORD_BOUNDARY = `(?!${WORD_BOUNDARY})`

const asciiClasses = new Map([
  ['alnum', 'A-Za-z0-9'], ['alpha', 'A-Za-z'], ['ascii', String.raw`\x00-\x7f`],
  ['blank', String.raw` \t`], ['cntrl', String.raw`\x00-\x1f\x7f`],
  ['digit', '0-9'], ['graph', String.raw`\x21-\x7e`], ['lower', 'a-z'],
  ['print', String.raw`\x20-\x7e`],
  ['punct', String.raw`\x21-\x2f\x3a-\x40\x5b-\x60\x7b-\x7e`],
  ['space', String.raw`\x09-\x0d `], ['upper', 'A-Z'],
  ['word', 'A-Za-z0-9_'], ['xdigit', 'A-Fa-f0-9'],
])

function escapeLiteral(value) {
  return value.replace(/[\\^$.*+?()[\]{}|]/gu, '\\$&')
}

function codePointEscape(value) {
  return '\\u{' + value.codePointAt(0).toString(16) + '}'
}

function negateClass(source) {
  return '[^' + source + ']'
}

function property(name, negative) {
  const prefix = negative ? '\\P' : '\\p'
  const normalized = name.replace(':', '=').replace(/^script=/i, 'Script=')
  for (const candidate of [normalized, 'Script=' + normalized]) {
    const source = prefix + '{' + candidate + '}'
    try {
      new RegExp(source, 'v')
      return source
    } catch {
      // A bare script name needs a Script= prefix in ECMAScript.
    }
  }
  throw new Error('unknown Unicode property ' + name)
}

class PatternParser {
  constructor(source, names, ignoreCase) {
    this.source = source
    this.names = names
    this.ignoreCase = ignoreCase
    this.offset = 0
  }

  peek() {
    return this.source[this.offset]
  }

  take() {
    const point = this.source.codePointAt(this.offset)
    if (point === undefined) throw new Error('unexpected end of regex')
    const value = String.fromCodePoint(point)
    this.offset += value.length
    return value
  }

  consume(expression) {
    const match = expression.exec(this.source.slice(this.offset))
    if (match) this.offset += match[0].length
    return match
  }

  skipSpace() {
    while (this.offset < this.source.length) {
      if (this.peek() === '#') {
        this.consume(/^#[^\n]*/)
      } else if (/^\p{White_Space}$/u.test(this.peek())) {
        this.take()
      } else {
        break
      }
    }
  }

  escape(inClass) {
    const token = this.take()
    switch (token) {
      case 'd': return DIGIT
      case 'D': return '\\P{Nd}'
      case 's': return SPACE
      case 'S': return '\\P{White_Space}'
      case 'w': return WORD
      case 'W': return negateClass(WORD)
      case 'b': if (!inClass) return WORD_BOUNDARY; break
      case 'B': if (!inClass) return NOT_WORD_BOUNDARY; break
      case 'A': if (!inClass) return '^'; break
      case 'z': if (!inClass) return END; break
      case 'a': return '\\x07'
      case 't': case 'n': case 'r': case 'f': case 'v': return '\\' + token
      case 'p': case 'P': {
        const match = this.consume(/^\{([^}]+)\}/) ?? this.consume(/^([A-Za-z])/)
        if (match) return property(match[1], token === 'P')
        break
      }
      case 'x': case 'u': case 'U': {
        const width = { x: 2, u: 4, U: 8 }[token]
        const match = this.consume(/^\{([a-fA-F0-9]+)\}/)
          ?? this.consume(new RegExp('^([a-fA-F0-9]{' + width + '})'))
        if (match) {
          const point = Number.parseInt(match[1], 16)
          if (point <= 0x10ffff && !(point >= 0xd800 && point <= 0xdfff)) {
            return '\\u{' + point.toString(16) + '}'
          }
        }
        break
      }
      default:
        if (/^[\x20-\x2f\x3a-\x40\x5b-\x60\x7b-\x7e]$/u.test(token)) {
          return codePointEscape(token)
        }
    }
    throw new Error('invalid escape \\' + token)
  }

  characterClass(state) {
    let source = '['
    if (this.peek() === '^') source += this.take()
    let haveMember = false
    while (this.offset < this.source.length) {
      if (state.extended) this.skipSpace()
      if (this.offset >= this.source.length) break
      const token = this.take()
      if (token === ']' && haveMember) return source + ']'
      if (token === '\\') {
        source += this.escape(true)
      } else if (token === '[') {
        const posix = this.consume(/^:(\^?)([a-z]+):\]/)
        if (posix) {
          const ascii = asciiClasses.get(posix[2])
          if (ascii === undefined) throw new Error('unknown ASCII character class ' + posix[2])
          source += '[' + posix[1] + ascii + ']'
        } else {
          source += this.characterClass(state)
        }
      } else if (token === '-' && haveMember && this.peek() !== ']' && this.peek() !== '-') {
        source += '-'
      } else if ((token === '&' || token === '-') && this.peek() === token && haveMember) {
        source += token + this.take()
      } else {
        // The Unicode set mode reserves ASCII punctuators inside classes.
        source += /[a-zA-Z0-9]/.test(token) || token.codePointAt(0) > 127
          ? token : codePointEscape(token)
      }
      haveMember = true
    }
    throw new Error('unclosed character class')
  }

  captureName() {
    const match = this.consume(/^([\p{Alphabetic}_][\p{Alphabetic}\p{Nd}_.[\]]*)>/u)
    if (!match) throw new Error('invalid capture name')
    const name = match[1]
    if (this.names.has(name)) throw new Error('duplicate capture name ' + name)
    this.names.add(name)
    return 'capture' + this.names.size
  }

  flags(state, enable, disable) {
    const updated = { ...state }
    for (const [list, value] of [[enable, true], [disable ?? '', false]]) {
      for (const flag of list) {
        if (flag === 'i') updated.ignoreCase = value
        if (flag === 'U') updated.ungreedy = value
        if (flag === 'x') updated.extended = value
      }
    }
    return updated
  }

  quantifier() {
    const simple = this.consume(/^[*+?]/)
    if (simple) return simple[0]
    if (this.peek() !== '{') return null
    const counted = this.consume(/^\{\d+(?:,\d*)?\}/)
    if (!counted) throw new Error('invalid counted repetition')
    return counted[0]
  }

  sequence(initialState, inGroup) {
    let state = { ...initialState }
    let source = ''
    while (this.offset < this.source.length) {
      if (state.extended) this.skipSpace()
      if (this.offset >= this.source.length) break
      const token = this.take()
      if (token === ')') {
        if (!inGroup) throw new Error('unexpected closing parenthesis')
        return source
      }
      if (token === '|') {
        source += '|'
        continue
      }
      let atom
      switch (token) {
        case '(': {
          let opening = '('
          let groupState = state
          if (this.peek() === '?') {
            this.take()
            if (this.consume(/^:/)) {
              opening = '(?:'
            } else if (this.consume(/^(?:P)?</)) {
              opening = '(?<' + this.captureName() + '>'
            } else {
              const modifiers = this.consume(/^([imsUx]*)(?:-([imsUx]+))?([:)])/)
              if (!modifiers || !(modifiers[1] || modifiers[2])) {
                throw new Error('unsupported group syntax')
              }
              groupState = this.flags(state, modifiers[1], modifiers[2])
              if (modifiers[3] === ')') {
                state = groupState
                continue
              }
              opening = '(?:'
            }
          }
          atom = opening + this.sequence(groupState, true) + ')'
          break
        }
        case '[': atom = this.characterClass(state); break
        case '\\': atom = this.escape(false); break
        case '.': atom = '[^\\n]'; break
        case '$': atom = END; break
        case '^': atom = '^'; break
        case '*': case '+': case '?': case '{':
          throw new Error('repetition requires an expression')
        default: atom = escapeLiteral(token)
      }

      if (token !== '(' && state.ignoreCase !== this.ignoreCase) {
        atom = (state.ignoreCase ? '(?i:' : '(?-i:') + atom + ')'
      }
      let quantified = false
      let quantifier
      if (state.extended) this.skipSpace()
      while ((quantifier = this.quantifier()) !== null) {
        if (state.extended) this.skipSpace()
        const lazy = this.peek() === '?'
        if (lazy) this.take()
        if (quantified || atom === '^' || atom.startsWith('(?=')
          || atom.startsWith('(?!') || atom.startsWith('(?<=') || atom.startsWith('(?<!')) {
          atom = '(?:' + atom + ')'
        }
        atom += quantifier + (lazy !== state.ungreedy ? '?' : '')
        quantified = true
        if (state.extended) this.skipSpace()
      }
      source += atom
    }
    if (inGroup) throw new Error('unclosed group')
    return source
  }
}

export function compilePatterns(patterns, flags) {
  const names = new Set()
  const state = { ignoreCase: flags.has('ignore-case'), extended: false, ungreedy: false }
  const alternatives = patterns.map((pattern) => {
    const source = flags.has('fixed-strings') ? escapeLiteral(pattern)
      : new PatternParser(pattern, names, state.ignoreCase).sequence(state, false)
    return '(?:' + source + ')'
  })
  let source = '(?:' + alternatives.join('|') + ')'
  if (flags.has('line-regexp')) source = '^' + source + END
  if (flags.has('word-regexp')) source = '(?<!' + WORD + ')' + source + '(?!' + WORD + ')'
  return new RegExp(source, state.ignoreCase ? 'gvi' : 'gv')
}

export function selectLine(regex, line, invert, collect) {
  regex.lastIndex = 0
  let match = regex.exec(line)
  if (invert) return match === null ? { text: line } : null
  if (match === null) return null
  if (!collect) return { text: line }
  const substrings = []
  while (match !== null) {
    if (match[0].length > 0) {
      substrings.push(match[0])
    } else {
      const point = line.codePointAt(regex.lastIndex)
      regex.lastIndex += point !== undefined && point > 0xffff ? 2 : 1
    }
    match = regex.exec(line)
  }
  return { text: line, substrings }
}
