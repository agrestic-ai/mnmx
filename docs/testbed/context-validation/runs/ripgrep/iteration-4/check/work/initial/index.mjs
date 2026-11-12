#!/usr/bin/env node
import fs from 'node:fs';
import { parseOptions } from './options.mjs';
import { compilePatterns } from './patterns.mjs';
import { compileGlobs, directoryFiles } from './traversal.mjs';

function stdinIsSearchable() {
  if (process.stdin.isTTY) return false;
  try {
    const type = fs.fstatSync(0);
    return type.isFIFO() || type.isFile() || type.isSocket();
  } catch {
    return false;
  }
}

function inputLines(content) {
  if (!content.length) return [];
  const text = content.toString('utf8');
  const lines = text.split('\n');
  if (text.endsWith('\n')) lines.pop();
  return lines;
}

function printLine(file, filename, number, text, matching, options) {
  const delimiter = matching ? ':' : '-';
  let prefix = filename ? file + delimiter : '';
  if (options.lineNumber) prefix += number + delimiter;
  process.stdout.write(prefix + text + '\n');
}

function* contextGroups(selected, before, after) {
  let first = 0;
  let last = -1;
  for (let index = 0; index < selected.length; index++) {
    if (!selected[index]) continue;
    const nextFirst = Math.max(0, index - before);
    const nextLast = Math.min(selected.length - 1, index + after);
    if (last < 0 || nextFirst > last + 1) {
      if (last >= 0) yield [first, last];
      first = nextFirst;
    }
    last = nextLast;
  }
  if (last >= 0) yield [first, last];
}

function run(args) {
  const options = parseOptions(args);
  const matcher = compilePatterns(options);
  const globs = compileGlobs(options.globs);
  const implicit = options.paths.length === 0;
  const operands = implicit ? [stdinIsSearchable() ? '-' : '.'] : options.paths;
  const useContext = options.before > 0 || options.after > 0;
  let selectedAnything = false;
  let emittedGroup = false;
  let readStdin = false;
  let encounteredError = false;

  function reportError(operand, error) {
    encounteredError = true;
    process.stderr.write('rg: ' + operand + ': ' + error.message + '\n');
  }

  function searchFile(display, source, recursive) {
    let content;
    try {
      if (source === 0) {
        content = readStdin ? Buffer.alloc(0) : fs.readFileSync(0);
        readStdin = true;
      } else {
        content = fs.readFileSync(source);
      }
    } catch (error) {
      reportError(display, error);
      return false;
    }

    const binaryOffset = options.text ? -1 : content.indexOf(0);
    if (recursive && binaryOffset >= 0) return false;
    const lines = inputLines(content);
    const isSelected = line => matcher.test(line) !== Boolean(options.invert);
    const useFilename = options.filename ?? (recursive || operands.length > 1);

    if (options.quiet || options.mode === 'filesWith' || options.mode === 'filesWithout') {
      const hasMatch = lines.some(isSelected);
      const selected = options.mode === 'filesWithout' ? !hasMatch : hasMatch;
      if (selected && !options.quiet) process.stdout.write(display + '\n');
      return selected;
    }

    const selected = lines.map(isSelected);
    const count = selected.reduce((total, value) => total + Number(value), 0);
    if (!count) return false;
    if (options.mode === 'count') {
      process.stdout.write((useFilename ? display + ':' : '') + count + '\n');
      return true;
    }

    if (binaryOffset >= 0) {
      const prefix = useFilename ? display + ': ' : '';
      process.stdout.write(prefix + 'binary file matches (found "\\0" byte around offset ' + binaryOffset + ')\n');
      return true;
    }

    function printInputLine(index, beforePrint = () => {}) {
      const matching = selected[index];
      const line = lines[index];
      if (matching && options.onlyMatching && !options.invert) {
        for (const match of matcher.nonemptyMatches(line)) {
          beforePrint();
          printLine(display, useFilename, index + 1, match, true, options);
        }
      } else {
        beforePrint();
        printLine(display, useFilename, index + 1, line, matching, options);
      }
    }

    if (useContext) {
      for (const [first, last] of contextGroups(selected, options.before, options.after)) {
        let started = false;
        function startGroup() {
          if (started) return;
          if (emittedGroup) process.stdout.write('--\n');
          emittedGroup = started = true;
        }
        for (let index = first; index <= last; index++) printInputLine(index, startGroup);
      }
    } else {
      for (let index = 0; index < lines.length; index++) {
        if (selected[index]) printInputLine(index);
      }
    }
    return true;
  }

  for (const operand of operands) {
    if (operand === '-') {
      if (searchFile('<stdin>', 0, false)) {
        selectedAnything = true;
        if (options.quiet) return 0;
      }
      continue;
    }

    let metadata;
    try {
      metadata = fs.lstatSync(operand);
    } catch (error) {
      reportError(operand, error);
      continue;
    }

    if (metadata.isDirectory()) {
      for (const file of directoryFiles(operand, implicit, options, globs, reportError)) {
        if (searchFile(file.display, file.absolute, true)) {
          selectedAnything = true;
          if (options.quiet) return 0;
        }
      }
    } else if (metadata.isFile() && searchFile(operand, operand, false)) {
      selectedAnything = true;
      if (options.quiet) return 0;
    }
  }

  if (encounteredError) return 2;
  return selectedAnything ? 0 : 1;
}

try {
  process.exitCode = run(process.argv.slice(2));
} catch (error) {
  process.stderr.write('rg: ' + error.message + '\n');
  process.exitCode = 2;
}
