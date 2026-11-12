import fs from 'node:fs'
import path from 'node:path'
import { parseArguments } from './arguments.mjs'
import { compilePatterns, selectLine } from './regex.mjs'
import { compileGlobs, walk } from './walk.mjs'

function* targets(operand, flags, globs) {
  if (operand === '-') {
    yield { stdin: true, label: '<stdin>', explicit: true }
    return
  }
  const root = path.resolve(operand ?? '.')
  const stat = fs.lstatSync(root)
  if (stat.isDirectory()) {
    yield* walk(root, operand ?? '', flags, globs)
  } else if (stat.isFile()) {
    yield { absolute: root, label: operand, explicit: true }
  }
}

function linesOf(contents) {
  if (contents === '') return []
  const lines = contents.split('\n')
  if (lines.at(-1) === '') lines.pop()
  return lines
}

function* contextGroups(selected, lineCount, before, after) {
  let group
  for (const index of selected.keys()) {
    const start = Math.max(0, index - before)
    const end = Math.min(lineCount - 1, index + after)
    if (group && start <= group.end + 1) {
      group.end = end
    } else {
      if (group) yield group
      group = { start, end }
    }
  }
  if (group) yield group
}

function* formattedGroup(group, selected, lines, filename, numberLines) {
  for (let index = group.start; index <= group.end; index++) {
    const match = selected.get(index)
    const separator = match ? ':' : '-'
    const filenamePrefix = filename === null ? '' : filename + separator
    const numberPrefix = numberLines ? String(index + 1) + separator : ''
    for (const text of match?.substrings ?? [lines[index]]) {
      yield filenamePrefix + numberPrefix + text + '\n'
    }
  }
}

function diagnose(error) {
  process.stderr.write('rg: ' + error.message + '\n')
}

function search(config, regex, globs) {
  const { flags, mode, before, after } = config
  const quiet = flags.has('quiet')
  const invert = flags.has('invert-match')
  const collect = flags.has('only-matching') && mode === 'lines' && !quiet
  const numberLines = flags.has('line-number')
  const showContext = before > 0 || after > 0
  const operands = config.paths.length ? config.paths : [process.stdin.isTTY ? null : '-']
  let sawError = false
  let sawSelection = false
  let wroteContext = false

  for (const operand of operands) {
    try {
      for (const target of targets(operand, flags, globs)) {
        let contents
        try {
          if (target.stdin) {
            contents = fs.readFileSync(0, 'utf8')
          } else {
            contents = fs.readFileSync(target.absolute, 'utf8')
          }
        } catch (error) {
          if (target.explicit) {
            diagnose(error)
            sawError = true
          }
          continue
        }
        if (!flags.has('text') && contents.includes('\0')) continue

        const lines = linesOf(contents)
        const selected = new Map()
        for (let index = 0; index < lines.length; index++) {
          const match = selectLine(regex, lines[index], invert, collect)
          if (match) {
            selected.set(index, match)
            if (mode === 'files-without' || mode === 'files-with' || quiet) break
          }
        }

        if (mode === 'files-without' ? selected.size !== 0 : selected.size === 0) continue
        sawSelection = true
        if (quiet) return 0

        if (mode === 'files-without' || mode === 'files-with') {
          process.stdout.write(target.label + '\n')
          continue
        }
        const showFilename = config.filename ?? (operands.length > 1 || !target.explicit)
        const filename = showFilename ? target.label : null
        if (mode === 'count') {
          process.stdout.write((showFilename ? filename + ':' : '') + selected.size + '\n')
          continue
        }
        for (const group of contextGroups(selected, lines.length, before, after)) {
          let firstRow = true
          for (const row of formattedGroup(group, selected, lines, filename, numberLines)) {
            if (firstRow && showContext) {
              if (wroteContext) process.stdout.write('--\n')
              wroteContext = true
              firstRow = false
            }
            process.stdout.write(row)
          }
        }
      }
    } catch (error) {
      diagnose(error)
      sawError = true
    }
  }
  return sawError ? 2 : sawSelection ? 0 : 1
}

try {
  const config = parseArguments(process.argv.slice(2))
  const regex = compilePatterns(config.patterns, config.flags)
  const globs = compileGlobs(config.globs)
  process.exitCode = search(config, regex, globs)
} catch (error) {
  diagnose(error)
  process.exitCode = 2
}
