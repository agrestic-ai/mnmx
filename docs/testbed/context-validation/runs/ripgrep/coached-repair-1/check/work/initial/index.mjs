#!/usr/bin/env node
import fs from 'node:fs';
import { parseArguments } from './arguments.mjs';
import { compileMatcher } from './matcher.mjs';
import { compileGlobs, walk } from './walk.mjs';

function readLines(contents) {
  if (!contents.length) return [];
  const lines = contents.split('\n');
  if (contents.endsWith('\n')) lines.pop();
  return lines;
}

function contextRanges(selected, lineCount, before, after) {
  const ranges = [];
  for (const index of selected) {
    const start = Math.max(0, index - before);
    const end = Math.min(lineCount - 1, index + after);
    const previous = ranges.at(-1);
    if (previous && start <= previous.end + 1) previous.end = end;
    else ranges.push({ start, end });
  }
  return ranges;
}

function* searchInputs(options, globs, onError) {
  const implicitDirectory = !options.paths.length && process.stdin.isTTY;
  const operands = options.paths.length ? options.paths : [implicitDirectory ? '.' : '-'];
  for (const operand of operands) {
    if (operand === '-') {
      yield { stdin: true, label: '<stdin>' };
      continue;
    }
    let stat;
    try {
      stat = fs.statSync(operand);
    } catch (error) {
      onError(operand, error);
      continue;
    }
    if (stat.isDirectory()) {
      yield* walk(operand, implicitDirectory ? '' : operand, options, globs, onError);
    } else if (stat.isFile()) {
      yield { absolute: operand, label: operand };
    } else {
      onError(operand, new Error('expected a regular file or directory'));
    }
  }
}

function run(options) {
  if (options.help) {
    process.stdout.write('Usage: node index.mjs [OPTIONS] PATTERN [PATH ...]\n');
    return 0;
  }
  if (options.version) {
    process.stdout.write('ripgrep 14.1.1 compatibility CLI\n');
    return 0;
  }

  const matcher = compileMatcher(options);
  const globs = compileGlobs(options.globs);
  const hasContext = options.before > 0 || options.after > 0;
  let matched = false;
  let failed = false;
  let stdin;
  let printedContextGroup = false;

  function onError(label, error) {
    failed = true;
    process.stderr.write('rg: ' + label + ': ' + error.message + '\n');
  }

  for (const input of searchInputs(options, globs, onError)) {
    let bytes;
    try {
      if (input.stdin) {
        stdin ??= fs.readFileSync(0);
        bytes = stdin;
      } else {
        bytes = fs.readFileSync(input.absolute);
      }
    } catch (error) {
      onError(input.label, error);
      continue;
    }

    const nul = options.a ? -1 : bytes.indexOf(0);
    if (nul >= 0 && input.recursive) continue;
    let contents = bytes.toString('utf8');
    if (nul >= 0) contents = contents.replaceAll('\0', '\n');
    const lines = readLines(contents);
    const selected = [];
    for (let index = 0; index < lines.length; index++) {
      if (!matcher.selects(lines[index])) continue;
      selected.push(index);
      if (options.q || options.mode === 'withMatch' || options.mode === 'withoutMatch') break;
    }

    const selectedInput = options.mode === 'withoutMatch' ? selected.length === 0 : selected.length > 0;
    if (!selectedInput) continue;
    matched = true;
    if (options.q) return 0;

    const withFilename = options.filename ?? (input.recursive || options.paths.length > 1);
    if (options.mode === 'withMatch' || options.mode === 'withoutMatch') {
      process.stdout.write(input.label + '\n');
      continue;
    }
    if (options.mode === 'count') {
      process.stdout.write((withFilename ? input.label + ':' : '') + selected.length + '\n');
      continue;
    }
    if (nul >= 0) {
      const prefix = withFilename ? input.label + ': ' : '';
      process.stdout.write(prefix + 'binary file matches (found "\\0" byte around offset ' + nul + ')\n');
      continue;
    }

    function writeLine(index, isMatch, content) {
      const delimiter = isMatch ? ':' : '-';
      const file = withFilename ? input.label + delimiter : '';
      const number = options.n ? (index + 1) + delimiter : '';
      process.stdout.write(file + number + content + '\n');
    }

    function* lineOutput(index, isMatch) {
      if (isMatch && options.o && !options.v) yield* matcher.matches(lines[index]);
      else yield lines[index];
    }

    if (!hasContext) {
      for (const index of selected) {
        for (const content of lineOutput(index, true)) writeLine(index, true, content);
      }
      continue;
    }

    const selectedIndices = new Set(selected);
    for (const { start, end } of contextRanges(selected, lines.length, options.before, options.after)) {
      let started = false;
      for (let index = start; index <= end; index++) {
        const isMatch = selectedIndices.has(index);
        for (const content of lineOutput(index, isMatch)) {
          if (!started) {
            if (printedContextGroup) process.stdout.write('--\n');
            started = printedContextGroup = true;
          }
          writeLine(index, isMatch, content);
        }
      }
    }
  }
  return failed ? 2 : matched ? 0 : 1;
}

process.stdout.on('error', error => {
  if (error.code === 'EPIPE') process.exit(0);
  throw error;
});

try {
  process.exitCode = run(parseArguments(process.argv.slice(2)));
} catch (error) {
  process.stderr.write('rg: ' + error.message + '\n');
  process.exitCode = 2;
}
