const word = '[\\p{Alphabetic}\\p{M}\\p{Nd}\\p{Pc}\\p{Join_Control}]';
const start = '(?<![\\s\\S])';
const end = '(?![\\s\\S])';

const shorthand = new Map([
  ['d', '[\\p{Nd}]'], ['D', '[^\\p{Nd}]'],
  ['s', '[\\p{White_Space}]'], ['S', '[^\\p{White_Space}]'],
  ['w', word], ['W', '[^' + word.slice(1)],
]);

const posixClasses = new Map([
  ['alnum', 'A-Za-z0-9'], ['alpha', 'A-Za-z'], ['ascii', '\\x00-\\x7f'],
  ['blank', '\\t '], ['cntrl', '\\x00-\\x1f\\x7f'], ['digit', '0-9'],
  ['graph', '\\x21-\\x7e'], ['lower', 'a-z'], ['print', '\\x20-\\x7e'],
  ['punct', '\\x21-\\x2f\\x3a-\\x40\\x5b-\\x60\\x7b-\\x7e'],
  ['space', '\\x09-\\x0d '], ['upper', 'A-Z'], ['word', 'A-Za-z0-9_'],
  ['xdigit', 'A-Fa-f0-9'],
]);

export function literal(value) {
  return Array.from(value, character => '\\u{' + character.codePointAt(0).toString(16) + '}').join('');
}

function propertyEscape(kind, name) {
  if (name.startsWith('^')) {
    name = name.slice(1);
    kind = kind === 'p' ? 'P' : 'p';
  }
  name = name.replace(/[\s-]/g, '_').replace(/:/g, '=');
  const prefixes = new Map([
    ['sc', 'Script'], ['scx', 'Script_Extensions'], ['gc', 'General_Category'],
    ['script', 'Script'], ['script_extensions', 'Script_Extensions'],
    ['general_category', 'General_Category'],
  ]);
  const [key, value] = name.split('=');
  const choices = value === undefined
    ? [key, 'Script=' + key, 'Script=' + key.charAt(0).toUpperCase() + key.slice(1)]
    : [(prefixes.get(key.toLowerCase()) ?? key) + '=' + value];
  for (const choice of choices) {
    const escape = '\\' + kind + '{' + choice + '}';
    try {
      new RegExp(escape, 'v');
      return escape;
    } catch {
      // A bare Rust property name can also be a script name.
    }
  }
  throw new Error('unknown Unicode property ' + name);
}

class PatternTranslator {
  constructor(pattern) {
    this.pattern = pattern;
    this.index = 0;
  }

  peek() {
    const codePoint = this.pattern.codePointAt(this.index);
    return codePoint === undefined ? '' : String.fromCodePoint(codePoint);
  }

  take() {
    const character = this.peek();
    this.index += character.length;
    return character;
  }

  skipExtended(flags) {
    if (!flags.x) return;
    while (this.peek()) {
      if (/\p{White_Space}/u.test(this.peek())) {
        this.take();
      } else if (this.peek() === '#') {
        while (this.peek() && this.take() !== '\n') continue;
      } else {
        break;
      }
    }
  }

  escape(inClass) {
    const character = this.take();
    if (shorthand.has(character)) return shorthand.get(character);
    if (character === 'p' || character === 'P') {
      const name = this.peek() === '{' ? this.bracedValue() : this.take();
      return propertyEscape(character, name);
    }
    if (!inClass) {
      if (character === 'A') return start;
      if (character === 'z') return end;
      if (character === 'b') return '(?:(?<!' + word + ')(?=' + word + ')|(?<=' + word + ')(?!' + word + '))';
      if (character === 'B') return '(?:(?<!' + word + ')(?!' + word + ')|(?<=' + word + ')(?=' + word + '))';
    }
    const control = new Map([
      ['a', '\x07'], ['f', '\f'], ['t', '\t'], ['n', '\n'], ['r', '\r'], ['v', '\v'],
    ]);
    if (control.has(character)) return literal(control.get(character));
    if ('xuU'.includes(character) && character) {
      const width = character === 'x' ? 2 : character === 'u' ? 4 : 8;
      let digits;
      if (this.peek() === '{') {
        digits = this.bracedValue();
      } else {
        digits = this.pattern.slice(this.index, this.index + width);
        if (digits.length !== width) throw new Error('incomplete hexadecimal escape');
        this.index += width;
      }
      if (!/^[0-9a-f]+$/i.test(digits)) throw new Error('invalid hexadecimal escape');
      const codePoint = Number.parseInt(digits, 16);
      if (codePoint > 0x10ffff || (codePoint >= 0xd800 && codePoint <= 0xdfff)) {
        throw new Error('invalid Unicode scalar value');
      }
      return literal(String.fromCodePoint(codePoint));
    }
    if (character && !/[a-zA-Z0-9]/.test(character)) return literal(character);
    throw new Error('unsupported escape \\' + character);
  }

  bracedValue() {
    this.take();
    const close = this.pattern.indexOf('}', this.index);
    if (close < 0) throw new Error('missing closing brace');
    const value = this.pattern.slice(this.index, close);
    this.index = close + 1;
    return value;
  }

  characterClass(flags) {
    const posix = /^:(\^?[a-z]+):\]/.exec(this.pattern.slice(this.index));
    if (posix) {
      const name = posix[1];
      const negate = name.startsWith('^');
      const set = posixClasses.get(negate ? name.slice(1) : name);
      if (set === undefined) throw new Error('unknown POSIX character class ' + name);
      this.index += posix[0].length;
      return '[' + (negate ? '^' : '') + set + ']';
    }
    this.skipExtended(flags);
    const negate = this.peek() === '^';
    if (negate) this.take();
    let union = '';
    let left;
    let operator;
    let first = true;

    function applyOperator() {
      const right = '[' + union + ']';
      union = '';
      if (!operator) {
        left = right;
      } else if (operator === '~~') {
        left = '[[' + left + '--' + right + '][' + right + '--' + left + ']]';
      } else {
        left = '[' + left + operator + right + ']';
      }
    }

    while (this.peek()) {
      this.skipExtended(flags);
      const next = this.pattern.slice(this.index, this.index + 2);
      if (next === '&&' || next === '--' || next === '~~') {
        if (first || !union) throw new Error('missing character-class operand');
        applyOperator();
        operator = next;
        this.index += 2;
        continue;
      }
      const character = this.take();
      if (character === ']' && !first) {
        if (!union) throw new Error('missing character-class operand');
        if (!operator) return '[' + (negate ? '^' : '') + union + ']';
        applyOperator();
        return negate ? '[^' + left + ']' : left;
      }
      if (character === '\\') {
        union += this.escape(true);
      } else if (character === '[') {
        union += this.characterClass(flags);
      } else if (character === '-' && union && this.peek() !== ']' && this.peek()) {
        union += '-';
      } else {
        union += literal(character);
      }
      first = false;
    }
    throw new Error('unclosed character class');
  }

  expression(initialFlags, inGroup = false) {
    let flags = initialFlags;
    let output = '';
    let caseScope = false;

    function updateCaseScope() {
      if (caseScope) output += ')';
      caseScope = flags.i !== initialFlags.i;
      if (caseScope) output += flags.i ? '(?i:' : '(?-i:';
    }

    while (this.peek()) {
      this.skipExtended(flags);
      const character = this.take();
      if (!character) break;
      if (character === ')') {
        if (!inGroup) throw new Error('unexpected closing parenthesis');
        return output + (caseScope ? ')' : '');
      }
      if (character === '(') {
        let groupFlags = flags;
        if (this.peek() === '?') {
          const tail = this.pattern.slice(this.index);
          const named = /^\?(?:P?<)[\p{L}_][\p{L}\p{N}_.\[\]]*>/u.exec(tail);
          const modifiers = /^\?([imsUx]*)(?:-([imsUx]+))?([:)])/.exec(tail);
          if (named) {
            this.index += named[0].length;
          } else if (modifiers) {
            this.index += modifiers[0].length;
            groupFlags = { ...flags };
            for (const flag of modifiers[1]) groupFlags[flag] = true;
            for (const flag of modifiers[2] ?? '') groupFlags[flag] = false;
            if (modifiers[3] === ')') {
              if (!modifiers[1] && !modifiers[2]) throw new Error('empty flag group');
              flags = groupFlags;
              updateCaseScope();
              continue;
            }
          } else {
            throw new Error('unsupported or invalid group syntax');
          }
        }
        const open = groupFlags.i === flags.i ? '(?:' : groupFlags.i ? '(?i:' : '(?-i:';
        output += open + this.expression(groupFlags, true) + ')';
      } else if (character === '[') {
        output += this.characterClass(flags);
      } else if (character === '\\') {
        output += this.escape(false);
      } else if (character === '.') {
        output += '[^\\n]';
      } else if (character === '^' || character === '$') {
        output += character === '^' ? start : end;
      } else if (character === '|') {
        if (caseScope) output += ')';
        caseScope = false;
        output += '|';
        updateCaseScope();
      } else if ('*+?{'.includes(character)) {
        let quantifier = character;
        if (character === '{') {
          const repetition = /^\d+(?:,\d*)?\}/.exec(this.pattern.slice(this.index));
          if (!repetition) throw new Error('invalid repetition');
          quantifier += repetition[0];
          this.index += repetition[0].length;
        }
        const lazy = this.peek() === '?';
        if (lazy) this.take();
        output += quantifier + (lazy !== Boolean(flags.U) ? '?' : '');
      } else {
        output += literal(character);
      }
    }
    if (inGroup) throw new Error('unclosed group');
    return output + (caseScope ? ')' : '');
  }
}

export function compilePatterns(options) {
  const flags = { i: Boolean(options.ignoreCase) };
  const patterns = options.patterns.map(pattern =>
    options.fixed ? literal(pattern) : new PatternTranslator(pattern).expression(flags));
  let source = '(?:' + patterns.join('|') + ')';
  if (options.word) source = '(?<!' + word + ')' + source + '(?!' + word + ')';
  if (options.wholeLine) source = start + source + end;

  const regex = new RegExp(source, flags.i ? 'iv' : 'v');
  const allMatches = new RegExp(regex.source, regex.flags + 'g');
  return {
    test(line) {
      return regex.test(line);
    },
    *nonemptyMatches(line) {
      for (const [match] of line.matchAll(allMatches)) {
        if (match) yield match;
      }
    },
  };
}
