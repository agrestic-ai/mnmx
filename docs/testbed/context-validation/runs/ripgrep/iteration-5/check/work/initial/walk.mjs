import fs from 'node:fs'
import path from 'node:path'

function escapeRegex(value) {
  return value.replace(/[\\^$.*+?()[\]{}|]/gu, '\\$&')
}

function globSource(glob, allowBraces) {
  let offset = 0

  function segment(inBraces) {
    let source = ''
    while (offset < glob.length) {
      const token = glob[offset++]
      if (inBraces && (token === '}' || token === ',')) {
        offset--
        return source
      }
      if (token === '\\') {
        if (offset === glob.length) throw new Error('dangling escape in glob ' + glob)
        source += escapeRegex(glob[offset++])
      } else if (token === '*') {
        const first = offset - 1
        while (glob[offset] === '*') offset++
        const completeComponent = first === 0 || glob[first - 1] === '/'
          || glob[first - 1] === '{' || glob[first - 1] === ','
        if (offset - first >= 2 && completeComponent && glob[offset] === '/') {
          offset++
          source += '(?:[^/]+/)*'
        } else if (offset - first >= 2 && completeComponent
          && (offset === glob.length || glob[offset] === ',' || glob[offset] === '}')) {
          source += '[\\s\\S]*'
        } else {
          source += '[^/]*'
        }
      } else if (token === '?') {
        source += '[^/]'
      } else if (token === '[') {
        const start = offset
        const negative = glob[offset] === '!' || glob[offset] === '^'
        if (negative) offset++
        let members = ''
        while (offset < glob.length && (glob[offset] !== ']' || members === '')) {
          const escaped = glob[offset] === '\\'
          if (escaped) offset++
          if (offset === glob.length) break
          const member = glob[offset++]
          members += escaped || /[\[\]\\^]/u.test(member)
            ? '\\u{' + member.codePointAt(0).toString(16) + '}' : member
        }
        if (glob[offset] !== ']') {
          throw new Error('unclosed character class in glob ' + glob.slice(start - 1))
        }
        offset++
        source += '(?!/)[' + (negative ? '^' : '') + members + ']'
      } else if (token === '{' && allowBraces) {
        const choices = [segment(true)]
        while (glob[offset] === ',') {
          offset++
          choices.push(segment(true))
        }
        if (glob[offset] !== '}') throw new Error('unclosed alternatives in glob ' + glob)
        offset++
        source += '(?:' + choices.join('|') + ')'
      } else {
        source += escapeRegex(token)
      }
    }
    return source
  }

  return segment(false)
}

function ruleFor(glob, include, allowBraces) {
  const directoryOnly = glob.endsWith('/')
  if (directoryOnly) glob = glob.slice(0, -1)
  const rooted = glob.startsWith('/')
  if (rooted) glob = glob.slice(1)
  if (!glob) return null
  return {
    include,
    directoryOnly,
    wholePath: rooted || glob.includes('/'),
    pattern: new RegExp('^(?:' + globSource(glob, allowBraces) + ')(?![\\s\\S])', 'u'),
  }
}

export function compileGlobs(globs) {
  return globs.flatMap((glob) => {
    const include = !glob.startsWith('!')
    const rule = ruleFor(include ? glob : glob.slice(1), include, true)
    return rule ? [rule] : []
  })
}

function trimTrailingSpaces(line) {
  let end = line.length
  while (end > 0 && line[end - 1] === ' ') {
    let escapes = 0
    for (let index = end - 2; index >= 0 && line[index] === '\\'; index--) escapes++
    if (escapes % 2 === 1) break
    end--
  }
  return line.slice(0, end)
}

function readIgnore(directory, name) {
  let contents
  try {
    contents = fs.readFileSync(path.join(directory, name), 'utf8')
  } catch {
    return []
  }

  return contents.split('\n').flatMap((line, index) => {
    line = trimTrailingSpaces(line.replace(/\r$/u, ''))
    if (index === 0) line = line.replace(/^\uFEFF/u, '')
    if (!line || line.startsWith('#')) return []
    const include = line.startsWith('!')
    try {
      const rule = ruleFor(include ? line.slice(1) : line, include, false)
      return rule ? [rule] : []
    } catch {
      // An invalid ignore entry cannot hide a path.
      return []
    }
  })
}

function matchingRule(rules, relative, basename, directory) {
  for (let index = rules.length - 1; index >= 0; index--) {
    const rule = rules[index]
    if (rule.directoryOnly && !directory) continue
    if (rule.pattern.test(rule.wholePath ? relative : basename)) return rule
  }
  return null
}

function hasGitMarker(directory) {
  try {
    const stat = fs.lstatSync(path.join(directory, '.git'))
    return stat.isDirectory() || stat.isFile()
  } catch {
    return false
  }
}

function enterDirectory(directory, parents, loadRules) {
  const gitMarker = hasGitMarker(directory)
  return {
    directory,
    inGit: gitMarker || Boolean(parents?.inGit),
    ignoreParent: parents,
    gitParent: gitMarker ? null : parents,
    ignores: loadRules ? readIgnore(directory, '.ignore') : [],
    gitignores: loadRules && (gitMarker || parents?.inGit)
      ? readIgnore(directory, '.gitignore') : [],
  }
}

function parentContext(root, loadRules) {
  const ancestors = []
  let directory = root
  while (path.dirname(directory) !== directory) {
    directory = path.dirname(directory)
    ancestors.push(directory)
  }
  return ancestors.reverse().reduce(
    (parents, ancestor) => enterDirectory(ancestor, parents, loadRules), null,
  )
}

function ignoreDecision(context, absolute, basename, directory) {
  for (let current = context; current; current = current.ignoreParent) {
    const rule = matchingRule(current.ignores, path.relative(current.directory, absolute),
      basename, directory)
    if (rule) return rule.include
  }
  for (let current = context; current; current = current.gitParent) {
    const rule = matchingRule(current.gitignores, path.relative(current.directory, absolute),
      basename, directory)
    if (rule) return rule.include
  }
  return null
}

function displayPath(base, relative) {
  return !base ? relative : base.endsWith('/') ? base + relative : base + '/' + relative
}

function compareEntries(left, right) {
  return Buffer.compare(Buffer.from(left.name), Buffer.from(right.name))
}

export function* walk(root, displayRoot, flags, globs) {
  const useIgnores = !flags.has('no-ignore')
  const hasIncludes = globs.some((rule) => rule.include)
  const rootContext = useIgnores
    ? parentContext(root, !flags.has('no-ignore-parent')) : null

  function* visit(directory, relative, parent, explicit) {
    const context = useIgnores ? enterDirectory(directory, parent, true) : null
    let entries
    try {
      entries = fs.readdirSync(directory, { withFileTypes: true })
    } catch (error) {
      if (explicit) throw error
      return
    }
    if (flags.has('sort')) entries.sort(compareEntries)
    for (const entry of entries) {
      const isDirectory = entry.isDirectory()
      if (!isDirectory && !entry.isFile()) continue
      const entryPath = relative ? relative + '/' + entry.name : entry.name
      const absolute = path.join(directory, entry.name)
      const override = matchingRule(globs, entryPath, entry.name, isDirectory)
      if (override && !override.include) continue
      if (!override) {
        if (!isDirectory && hasIncludes) continue
        const included = ignoreDecision(context, absolute, entry.name, isDirectory)
        if (included === false) continue
        if (included !== true && !flags.has('hidden') && entry.name.startsWith('.')) continue
      }
      if (isDirectory) {
        yield* visit(absolute, entryPath, context, false)
      } else {
        yield { absolute, label: displayPath(displayRoot, entryPath), explicit: false }
      }
    }
  }

  yield* visit(root, '', rootContext, true)
}
