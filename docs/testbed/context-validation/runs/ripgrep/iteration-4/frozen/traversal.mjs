import fs from 'node:fs';
import path from 'node:path';
import { literal } from './patterns.mjs';

const end = '(?![\\s\\S])';

function bracketExpression(pattern, opening) {
  let index = opening + 1;
  const negated = pattern[index] === '!' || pattern[index] === '^';
  if (negated) index++;
  let contents = '';
  while (index < pattern.length) {
    const character = String.fromCodePoint(pattern.codePointAt(index));
    index += character.length;
    if (character === ']' && contents) {
      return { source: '(?!/)[' + (negated ? '^' : '') + contents + ']', index };
    }
    if (character === '\\' && index < pattern.length) {
      const escaped = String.fromCodePoint(pattern.codePointAt(index));
      contents += literal(escaped);
      index += escaped.length;
    } else if (character === '-' && contents && pattern[index] !== ']') {
      contents += '-';
    } else {
      contents += literal(character);
    }
  }
  throw new Error('unclosed glob character class');
}

function globExpression(pattern) {
  let index = 0;

  function compile(inAlternatives = false) {
    let source = '';
    while (index < pattern.length) {
      const offset = index;
      const character = String.fromCodePoint(pattern.codePointAt(index));
      index += character.length;
      if (character === '\\') {
        if (index === pattern.length) throw new Error('dangling glob escape');
        const escaped = String.fromCodePoint(pattern.codePointAt(index));
        source += literal(escaped);
        index += escaped.length;
      } else if (character === '?') {
        source += '[^/]';
      } else if (character === '*') {
        while (pattern[index] === '*') index++;
        const segmentStart = offset === 0 || '/{,'.includes(pattern[offset - 1]);
        const segmentEnd = index === pattern.length || '/},'.includes(pattern[index]);
        if (index - offset < 2 || !segmentStart || !segmentEnd) {
          source += '[^/]*';
        } else if (pattern[index] === '/') {
          source += '(?:[^/]+/)*';
          index++;
        } else {
          source += '[\\s\\S]*';
        }
      } else if (character === '[') {
        const bracket = bracketExpression(pattern, offset);
        source += bracket.source;
        index = bracket.index;
      } else if (character === '{') {
        source += '(?:' + compile(true) + ')';
      } else if (inAlternatives && character === ',') {
        source += '|';
      } else if (inAlternatives && character === '}') {
        return source;
      } else {
        source += literal(character);
      }
    }
    if (inAlternatives) throw new Error('unclosed glob alternatives');
    return source;
  }

  return compile();
}

function compileRule(pattern, include) {
  const rooted = pattern.startsWith('/');
  if (rooted) pattern = pattern.slice(1);
  const directoriesOnly = pattern.endsWith('/');
  if (directoriesOnly) pattern = pattern.slice(0, -1);
  if (!pattern) return undefined;
  const matchBasename = !rooted && !pattern.includes('/');
  const regex = new RegExp('^(?:' + globExpression(pattern) + ')' + end, 'u');
  return {
    include,
    matches(relativePath, basename, isDirectory) {
      return (!directoriesOnly || isDirectory) &&
        regex.test(matchBasename ? basename : relativePath);
    },
  };
}

export function compileGlobs(globs) {
  const rules = globs.map(glob => {
    const include = !glob.startsWith('!');
    try {
      const rule = compileRule(include ? glob : glob.slice(1), include);
      if (!rule) throw new Error('empty glob');
      return rule;
    } catch (error) {
      throw new Error('invalid glob ' + JSON.stringify(glob) + ': ' + error.message);
    }
  });
  return { rules, hasIncludes: rules.some(rule => rule.include) };
}

function stripTrailingSpaces(line) {
  while (line.endsWith(' ')) {
    let index = line.length - 2;
    while (index >= 0 && line[index] === '\\') index--;
    if ((line.length - 2 - index) % 2 !== 0) break;
    line = line.slice(0, -1);
  }
  return line;
}

function readIgnoreRules(directory, filename) {
  let content;
  try {
    content = fs.readFileSync(path.join(directory, filename), 'utf8');
  } catch {
    return [];
  }
  const rules = [];
  for (const raw of content.replace(/^\uFEFF/, '').split('\n')) {
    const line = stripTrailingSpaces(raw.replace(/\r$/, ''));
    if (!line || line.startsWith('#')) continue;
    const include = line.startsWith('!');
    try {
      const rule = compileRule(include ? line.slice(1) : line, include);
      if (rule) rules.push(rule);
    } catch {
      // Ignore files can contain malformed rules alongside valid ones.
    }
  }
  return rules;
}

function hasGitMarker(directory) {
  return fs.existsSync(path.join(directory, '.git'));
}

function directoryRules(directory, parent, options) {
  if (options.noIgnore) return parent;
  const isRepo = hasGitMarker(directory);
  return {
    directory,
    local: readIgnoreRules(directory, '.ignore'),
    git: parent.inRepo || isRepo ? readIgnoreRules(directory, '.gitignore') : [],
    inRepo: parent.inRepo || isRepo,
    parent,
    gitParent: isRepo ? undefined : parent,
  };
}

function initialRules(root, options) {
  const ancestors = [];
  let directory = path.dirname(root);
  while (directory !== root) {
    ancestors.push(directory);
    const next = path.dirname(directory);
    if (next === directory) break;
    directory = next;
  }
  if (options.noIgnore) return { inRepo: false };
  if (options.noIgnoreParent) return { inRepo: ancestors.some(hasGitMarker) };
  let stack = { inRepo: false };
  for (const ancestor of ancestors.reverse()) stack = directoryRules(ancestor, stack, options);
  return stack;
}

function matchedRule(rules, relativePath, basename, isDirectory) {
  return rules.findLast(rule => rule.matches(relativePath, basename, isDirectory));
}

function ignoreDecision(stack, absolutePath, basename, isDirectory, kind) {
  let current = stack;
  while (current?.directory) {
    const relative = path.relative(current.directory, absolutePath);
    const rule = matchedRule(current[kind], relative, basename, isDirectory);
    if (rule) return rule.include;
    current = kind === 'git' ? current.gitParent : current.parent;
  }
  return undefined;
}

function shouldVisit(entry, paths, options, globs, stack) {
  const isDirectory = entry.isDirectory();
  const override = matchedRule(globs.rules, paths.relative, entry.name, isDirectory);
  if (override) return override.include;
  if (!isDirectory && globs.hasIncludes) return false;

  const local = ignoreDecision(stack, paths.absolute, entry.name, isDirectory, 'local');
  const git = local ?? ignoreDecision(stack, paths.absolute, entry.name, isDirectory, 'git');
  if (git !== undefined) return git;
  return options.hidden || !entry.name.startsWith('.');
}

function joinDisplay(parent, child) {
  if (!parent || parent.endsWith('/')) return parent + child;
  return parent + '/' + child;
}

export function* directoryFiles(operand, implicit, options, globs, reportError) {
  const root = path.resolve(operand);
  const initial = initialRules(root, options);

  function* walk(directory, relative, display, parentRules) {
    const rules = directoryRules(directory, parentRules, options);
    let entries;
    try {
      entries = fs.readdirSync(directory, { withFileTypes: true });
    } catch (error) {
      reportError(display || '.', error);
      return;
    }

    for (const entry of entries) {
      if (!entry.isDirectory() && !entry.isFile()) continue;
      const paths = {
        absolute: path.join(directory, entry.name),
        relative: joinDisplay(relative, entry.name),
        display: joinDisplay(display, entry.name),
      };
      if (!shouldVisit(entry, paths, options, globs, rules)) continue;
      if (entry.isDirectory()) {
        yield* walk(paths.absolute, paths.relative, paths.display, rules);
      } else {
        yield paths;
      }
    }
  }

  const files = walk(root, '', implicit ? '' : operand, initial);
  if (options.sort) {
    yield* Array.from(files).sort((a, b) => Buffer.compare(Buffer.from(a.relative), Buffer.from(b.relative)));
  } else {
    yield* files;
  }
}
