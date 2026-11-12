import fs from 'node:fs';
import path from 'node:path';

function literal(character) {
  return character.replace(/[\\^$.*+?()[\]{}|]/g, '\\$&');
}

function globSource(pattern) {
  let source = '';
  let braces = 0;
  for (let index = 0; index < pattern.length; index++) {
    const character = pattern[index];
    const next = pattern[index + 1];
    if (character === '\\') {
      if (next === undefined) throw new Error('unfinished glob escape');
      source += literal(next);
      index++;
    } else if (character === '*') {
      const end = /^\*+/.exec(pattern.slice(index))[0].length + index;
      const wholeSegment = end - index >= 2 && (index === 0 || pattern[index - 1] === '/')
        && (end === pattern.length || pattern[end] === '/');
      if (wholeSegment && pattern[end] === '/') {
        source += '(?:[^/]+/)*';
        index = end;
      } else {
        source += wholeSegment ? '[\\s\\S]*' : '[^/]*';
        index = end - 1;
      }
    } else if (character === '?') {
      source += '[^/]';
    } else if (character === '[') {
      let contents = '';
      let cursor = index + 1;
      if (pattern[cursor] === '!' || pattern[cursor] === '^') {
        contents = '^';
        cursor++;
      }
      if (pattern[cursor] === ']') {
        contents += '\\]';
        cursor++;
      }
      while (cursor < pattern.length && pattern[cursor] !== ']') {
        const item = pattern[cursor++];
        if (item === '\\') {
          if (cursor === pattern.length) throw new Error('unfinished glob class escape');
          contents += '\\u{' + pattern.codePointAt(cursor).toString(16) + '}';
          cursor += pattern.codePointAt(cursor) > 0xffff ? 2 : 1;
        } else {
          contents += item === '[' ? '\\[' : item === '^' ? '\\^' : item;
        }
      }
      if (cursor === pattern.length) throw new Error('unclosed glob character class');
      source += '(?!/)[' + contents + ']';
      index = cursor;
    } else if (character === '{') {
      source += '(?:';
      braces++;
    } else if (character === '}' && braces) {
      source += ')';
      braces--;
    } else if (character === ',' && braces) {
      source += '|';
    } else {
      source += literal(character);
    }
  }
  if (braces) throw new Error('unclosed glob alternation');
  return source;
}

function trimTrailingSpaces(text) {
  let end = text.length;
  while (text[end - 1] === ' ') {
    let previous = end - 2;
    while (text[previous] === '\\') previous--;
    if ((end - 2 - previous) % 2 === 1) break;
    end--;
  }
  return text.slice(0, end);
}

function makeRule(text, commandLine) {
  const line = commandLine ? text : trimTrailingSpaces(text);
  if (!line || (!commandLine && line.startsWith('#'))) return undefined;
  const negated = line.startsWith('!');
  let pattern = negated ? line.slice(1) : line;
  const rooted = pattern.startsWith('/');
  const directoryOnly = pattern.endsWith('/') && !pattern.endsWith('\\/');
  if (rooted) pattern = pattern.slice(1);
  if (directoryOnly) pattern = pattern.slice(0, -1);
  if (!pattern) return undefined;
  const basename = !rooted && !pattern.includes('/');
  return {
    include: commandLine ? !negated : negated,
    directoryOnly,
    basename,
    regex: new RegExp('^(?:' + globSource(pattern) + ')$', 'u'),
  };
}

function lastMatchingRule(rules, relative, directory) {
  const name = relative.slice(relative.lastIndexOf('/') + 1);
  for (let index = rules.length - 1; index >= 0; index--) {
    const rule = rules[index];
    if ((!rule.directoryOnly || directory) && rule.regex.test(rule.basename ? name : relative)) {
      return rule.include;
    }
  }
  return undefined;
}

export function compileGlobs(patterns) {
  const rules = patterns.map(pattern => makeRule(pattern, true)).filter(Boolean);
  return {
    hasIncludes: rules.some(rule => rule.include),
    match(relative, directory) {
      return lastMatchingRule(rules, relative, directory);
    },
  };
}

function loadRules(directory, filename) {
  let contents;
  try {
    contents = fs.readFileSync(path.join(directory, filename), 'utf8');
  } catch {
    return [];
  }
  const rules = [];
  for (const line of contents.split(/\r?\n/)) {
    try {
      const rule = makeRule(line, false);
      if (rule) rules.push(rule);
    } catch {
      // Malformed ignore rules do not prevent usable rules from being applied.
    }
  }
  return rules;
}

function hasGitMarker(directory) {
  try {
    const marker = fs.lstatSync(path.join(directory, '.git'));
    return marker.isDirectory() || marker.isFile();
  } catch {
    return false;
  }
}

function extendRules(parent, directory, options, load) {
  const marker = hasGitMarker(directory);
  const inGit = marker || parent.inGit;
  if (!load || options.noIgnore) return { ...parent, inGit };
  const ignoreRules = loadRules(directory, '.ignore');
  const gitRules = inGit ? loadRules(directory, '.gitignore') : [];
  const previousGit = marker ? [] : parent.git;
  return {
    inGit,
    ignore: ignoreRules.length ? [...parent.ignore, { directory, rules: ignoreRules }] : parent.ignore,
    git: gitRules.length ? [...previousGit, { directory, rules: gitRules }] : previousGit,
  };
}

function parentRules(root, options) {
  let state = { inGit: false, ignore: [], git: [] };
  if (options.noIgnore) return state;
  const parents = [];
  let directory = root;
  while (path.dirname(directory) !== directory) {
    directory = path.dirname(directory);
    parents.push(directory);
  }
  for (const parent of parents.reverse()) {
    state = extendRules(state, parent, options, !options.noIgnoreParent);
  }
  return state;
}

function inheritedMatch(ruleSets, absolute, directory) {
  for (let index = ruleSets.length - 1; index >= 0; index--) {
    const set = ruleSets[index];
    const result = lastMatchingRule(set.rules, path.relative(set.directory, absolute), directory);
    if (result !== undefined) return result;
  }
  return undefined;
}

function childLabel(parent, name) {
  return !parent || parent.endsWith('/') ? parent + name : parent + '/' + name;
}

export function* walk(root, label, options, globs, onError) {
  function* descend(absolute, display, relative, parent) {
    const state = options.noIgnore ? parent : extendRules(parent, absolute, options, true);
    let entries;
    try {
      entries = fs.readdirSync(absolute, { withFileTypes: true });
    } catch (error) {
      onError(display || '.', error);
      return;
    }
    if (options.sort) {
      entries.sort((a, b) => Buffer.compare(Buffer.from(a.name), Buffer.from(b.name)));
    }
    for (const entry of entries) {
      const directory = entry.isDirectory();
      if (!directory && !entry.isFile()) continue;
      const childAbsolute = path.join(absolute, entry.name);
      const childRelative = childLabel(relative, entry.name);
      const childDisplay = childLabel(display, entry.name);
      const override = globs.match(childRelative, directory);
      if (override === false || (!directory && override === undefined && globs.hasIncludes)) continue;
      if (override === undefined) {
        const ignored = inheritedMatch(state.ignore, childAbsolute, directory)
          ?? inheritedMatch(state.git, childAbsolute, directory);
        if (ignored === false) continue;
        if (ignored === undefined && !options.hidden && entry.name.startsWith('.')) continue;
      }

      if (directory) yield* descend(childAbsolute, childDisplay, childRelative, state);
      else yield { absolute: childAbsolute, label: childDisplay, recursive: true };
    }
  }

  const absolute = path.resolve(root);
  yield* descend(absolute, label, '', parentRules(absolute, options));
}
