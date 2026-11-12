const unicodeWord = '[\\p{Alphabetic}\\p{M}\\p{Nd}\\p{Pc}\\u200C\\u200D]';
const asciiWord = '[A-Za-z0-9_]';
const posixClasses = new Map(Object.entries({
  alnum: 'A-Za-z0-9', alpha: 'A-Za-z', ascii: '\\x00-\\x7F', blank: '\\x09\\x20',
  cntrl: '\\x00-\\x1F\\x7F', digit: '0-9', graph: '\\x21-\\x7E', lower: 'a-z',
  print: '\\x20-\\x7E', punct: '\\x21-\\x2F\\x3A-\\x40\\x5B-\\x60\\x7B-\\x7E',
  space: '\\x09-\\x0D\\x20', upper: 'A-Z', word: 'A-Za-z0-9_', xdigit: 'A-Fa-f0-9',
}));

function codePointEscape(character) {
  return '\\u{' + character.codePointAt(0).toString(16) + '}';
}

function normalizeName(name) {
  return name.replace(/[\s_-]/g, '').toLowerCase();
}

const propertyAliases = new Map(Object.entries({
  alpha: 'Alphabetic', digit: 'Decimal_Number', cntrl: 'Control', space: 'White_Space',
  whitespace: 'White_Space', word: 'Word', punct: 'Punctuation', decimalnumber: 'Decimal_Number',
  uppercaseletter: 'Uppercase_Letter', lowercaseletter: 'Lowercase_Letter',
  lowercase: 'Lowercase', uppercase: 'Uppercase', joincontrol: 'Join_Control',
  number: 'Number', letter: 'Letter', mark: 'Mark', alphabetic: 'Alphabetic',
}));

function propertyExpression(rawName, negated) {
  const fields = rawName.split(/[:=]/);
  const [kind, value] = fields.length === 2 ? fields : ['', rawName];
  const property = normalizeName(kind);
  const alias = propertyAliases.get(normalizeName(value));
  if (!kind && alias === 'Word') return negated ? '[^' + unicodeWord + ']' : unicodeWord;
  const titleCase = value.split(/[\s_-]+/).map(part => {
    return part.charAt(0).toUpperCase() + part.slice(1).toLowerCase();
  }).join('_');
  const names = [...new Set([value, alias, titleCase].filter(Boolean))];
  const prefixes = new Map([
    ['sc', ['Script=']], ['script', ['Script=']], ['scx', ['Script_Extensions=']],
    ['scriptextensions', ['Script_Extensions=']], ['gc', ['General_Category=']],
    ['generalcategory', ['General_Category=']], ['', ['', 'Script=']],
  ]).get(property) ?? [];
  for (const prefix of prefixes) {
    for (const name of names) {
      const source = '\\' + (negated ? 'P' : 'p') + '{' + prefix + name + '}';
      try {
        new RegExp(source, 'v');
        return source;
      } catch {
        // Try the next permitted property spelling.
      }
    }
  }
  throw new Error('unknown Unicode property: ' + rawName);
}

function wordBoundary(word, variant) {
  const left = '(?<=' + word + ')';
  const right = '(?=' + word + ')';
  const noLeft = '(?<!' + word + ')';
  const noRight = '(?!' + word + ')';
  switch (variant) {
    case 'start': return noLeft + right;
    case 'end': return left + noRight;
    case 'start-half': return noLeft;
    case 'end-half': return noRight;
    case 'boundary': return '(?:' + left + noRight + '|' + noLeft + right + ')';
    case 'non-boundary': return '(?:' + left + right + '|' + noLeft + noRight + ')';
    default: throw new Error('unknown word boundary: ' + variant);
  }
}

function translate(pattern, captureNames) {
  let offset = 0;
  const frames = [{ flags: new Set(['u']), suffix: '', baseCase: false }];
  const current = () => frames.at(-1);
  const hasFlag = flag => current().flags.has(flag);

  function nextCharacter() {
    if (offset >= pattern.length) return '';
    const character = String.fromCodePoint(pattern.codePointAt(offset));
    offset += character.length;
    return character;
  }

  function skipSpacing() {
    if (!hasFlag('x')) return;
    while (offset < pattern.length) {
      if (/\s/u.test(pattern[offset])) {
        offset++;
      } else if (pattern[offset] === '#') {
        const newline = pattern.indexOf('\n', offset);
        offset = newline === -1 ? pattern.length : newline + 1;
      } else {
        return;
      }
    }
  }

  function readEscape(inClass) {
    const character = nextCharacter();
    if (!character) throw new Error('unfinished escape');
    const unicode = hasFlag('u');
    const word = unicode ? unicodeWord : asciiWord;
    const shorthand = new Map([
      ['d', unicode ? '\\p{Nd}' : '[0-9]'],
      ['s', unicode ? '\\p{White_Space}' : '[\\x09-\\x0D\\x20]'],
      ['w', word],
    ]).get(character.toLowerCase());
    if (shorthand) {
      return { source: character === character.toLowerCase() ? shorthand : '[^' + shorthand + ']' };
    }
    if (character === 'p' || character === 'P') {
      if (!unicode) throw new Error('Unicode properties require Unicode mode');
      let name = nextCharacter();
      if (name === '{') {
        const end = pattern.indexOf('}', offset);
        if (end === -1) throw new Error('unclosed Unicode property');
        name = pattern.slice(offset, end);
        offset = end + 1;
      }
      return { source: propertyExpression(name, character === 'P') };
    }
    if (!inClass && (character === 'b' || character === 'B')) {
      let variant = character === 'b' ? 'boundary' : 'non-boundary';
      if (character === 'b' && pattern[offset] === '{' && /[a-z]/i.test(pattern[offset + 1] ?? '')) {
        const end = pattern.indexOf('}', offset);
        if (end === -1) throw new Error('unclosed word boundary');
        variant = pattern.slice(offset + 1, end);
        offset = end + 1;
      }
      return { source: wordBoundary(word, variant) };
    }
    if (!inClass && (character === 'A' || character === 'z')) {
      return { source: character === 'A' ? '^' : '$' };
    }
    if (character === 'x' || character === 'u' || character === 'U') {
      const widths = { x: 2, u: 4, U: 8 };
      const expression = pattern[offset] === '{' ? /^\{([a-f\d]+)\}/i
        : new RegExp('^([a-f\\d]{' + widths[character] + '})', 'i');
      const match = expression.exec(pattern.slice(offset));
      if (!match) throw new Error('invalid hexadecimal escape');
      const point = Number.parseInt(match[1], 16);
      if (point > 0x10ffff || (point >= 0xd800 && point <= 0xdfff)) {
        throw new Error('invalid Unicode scalar value');
      }
      offset += match[0].length;
      return { source: '\\u{' + point.toString(16) + '}', scalar: true };
    }
    const controls = { a: 7, f: 12, t: 9, n: 10, r: 13, v: 11 };
    if (Object.hasOwn(controls, character)) {
      return { source: '\\x' + controls[character].toString(16).padStart(2, '0'), scalar: true };
    }
    if (/^[\p{L}\p{N}]$/u.test(character)) throw new Error('unsupported escape: \\' + character);
    return { source: codePointEscape(character), scalar: true };
  }

  function readClass() {
    const negated = pattern[offset] === '^';
    if (negated) offset++;
    let result;
    let pendingOperator;
    let items = [];

    skipSpacing();
    if (pattern[offset] === ']') {
      items.push({ source: codePointEscape(nextCharacter()), scalar: true });
    }

    function finishUnion() {
      if (!items.length) throw new Error('empty character class operand');
      let source = '';
      for (let index = 0; index < items.length; index++) {
        const item = items[index];
        if (item.scalar && items[index + 1]?.dash && items[index + 2]?.scalar) {
          source += item.source + '-' + items[index + 2].source;
          index += 2;
        } else {
          if (item.dash && index > 0 && index < items.length - 1) {
            throw new Error('invalid character range');
          }
          source += item.source;
        }
      }
      const union = '[' + source + ']';
      if (!pendingOperator) result = union;
      else if (pendingOperator === '~~') result = '[[' + result + '--' + union + '][' + union + '--' + result + ']]';
      else result = '[' + result + pendingOperator + union + ']';
      items = [];
    }

    while (offset < pattern.length) {
      skipSpacing();
      const character = nextCharacter();
      if (character === ']') {
        finishUnion();
        return negated ? '[^' + result + ']' : result;
      }
      if (character === '\\') {
        items.push(readEscape(true));
      } else if (character === '[') {
        const posix = /^:(\^?)([a-z]+):\]/.exec(pattern.slice(offset));
        if (posix) {
          const source = posixClasses.get(posix[2]);
          if (!source) throw new Error('unknown POSIX character class: ' + posix[2]);
          offset += posix[0].length;
          items.push({ source: '[' + posix[1] + source + ']' });
        } else {
          items.push({ source: readClass() });
        }
      } else if ('&-~'.includes(character) && pattern[offset] === character) {
        finishUnion();
        pendingOperator = character + character;
        offset++;
      } else if (character) {
        items.push({ source: codePointEscape(character), scalar: character !== '-', dash: character === '-' });
      }
    }
    throw new Error('unclosed character class');
  }

  function openGroup(start) {
    const frame = { flags: new Set(current().flags), suffix: '', baseCase: hasFlag('i'), start };
    const tail = pattern.slice(offset);
    if (!tail.startsWith('?')) {
      frames.push(frame);
      return '(';
    }
    const modifiers = /^\?([imsUxu]*)(?:-([imsUxu]+))?([:)])/.exec(tail);
    if (modifiers) {
      const [, added, removed = '', close] = modifiers;
      if (!added && !removed && close !== ':') throw new Error('empty regex flag declaration');
      offset += modifiers[0].length;
      for (const flag of added) frame.flags.add(flag);
      for (const flag of removed) frame.flags.delete(flag);
      const oldCase = hasFlag('i');
      const newCase = frame.flags.has('i');
      const prefix = oldCase === newCase ? '(?:' : newCase ? '(?i:' : '(?-i:';
      if (close === ')') {
        current().flags = frame.flags;
        if (oldCase === newCase) return '';
        current().suffix += ')';
      } else {
        frame.baseCase = newCase;
        frames.push(frame);
      }
      return prefix;
    }
    const capture = /^\?(?:P?<)([a-zA-Z_][a-zA-Z0-9_]*)>/.exec(tail);
    if (capture) {
      const name = capture[1];
      if (captureNames.has(name)) throw new Error('duplicate capture name: ' + name);
      captureNames.add(name);
      offset += capture[0].length;
      frames.push(frame);
      // The name is validated above and does not affect the emitted match.
      return '(';
    }
    throw new Error('unsupported regex group');
  }

  let source = '';
  let atomStart;
  let quantified = false;
  while (offset < pattern.length) {
    skipSpacing();
    const character = nextCharacter();
    if (!character) break;
    const isQuantifier = '*+?{'.includes(character);
    if (!isQuantifier) {
      atomStart = source.length;
      quantified = false;
    }
    if (character === '\\') {
      source += readEscape(false).source;
    } else if (character === '.') {
      source += '[^\\n]';
    } else if (character === '[') {
      source += readClass();
    } else if (character === '(') {
      source += openGroup(atomStart);
      atomStart = undefined;
    } else if (character === ')') {
      if (frames.length === 1) throw new Error('unopened group');
      const frame = frames.pop();
      atomStart = frame.start;
      source += frame.suffix + ')';
    } else if (character === '|') {
      atomStart = undefined;
      const frame = current();
      source += frame.suffix + '|';
      frame.suffix = '';
      if (frame.baseCase !== hasFlag('i')) {
        source += hasFlag('i') ? '(?i:' : '(?-i:';
        frame.suffix = ')';
      }
    } else if (isQuantifier) {
      if (atomStart === undefined) throw new Error('repetition requires an expression');
      if (quantified) {
        source = source.slice(0, atomStart) + '(?:' + source.slice(atomStart) + ')';
      }
      const repetition = character === '{' ? /^\d+(?:,\d*)?\}/.exec(pattern.slice(offset)) : null;
      if (character === '{' && !repetition) throw new Error('invalid repetition');
      if (repetition) offset += repetition[0].length;
      source += character + (repetition?.[0] ?? '');
      const lazy = pattern[offset] === '?';
      if (lazy) offset++;
      if (lazy !== hasFlag('U')) source += '?';
      quantified = true;
    } else {
      source += character === '^' || character === '$' ? character : codePointEscape(character);
    }
  }
  if (frames.length !== 1) throw new Error('unclosed group');
  return source + frames[0].suffix;
}

export function compileMatcher(options) {
  const captureNames = new Set();
  const sources = options.patterns.map(pattern => {
    if (options.F) return Array.from(pattern, codePointEscape).join('');
    return translate(options.i ? '(?i)' + pattern : pattern, captureNames);
  });
  let source = '(?:' + sources.join('|') + ')';
  if (options.w) source = '(?<!' + unicodeWord + ')' + source + '(?!' + unicodeWord + ')';
  if (options.x) source = '^' + source + '$';
  const flags = options.F && options.i ? 'iv' : 'v';
  const selected = new RegExp(source, flags);
  const substrings = new RegExp(source, flags + 'g');

  return {
    selects(line) {
      return selected.test(line) !== Boolean(options.v);
    },
    *matches(line) {
      substrings.lastIndex = 0;
      let match;
      while ((match = substrings.exec(line)) !== null) {
        if (match[0]) {
          yield match[0];
        } else {
          const point = line.codePointAt(match.index);
          if (point === undefined) break;
          substrings.lastIndex += point > 0xffff ? 2 : 1;
        }
      }
    },
  };
}
