import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'

const entry = fileURLToPath(new URL('./index.mjs', import.meta.url))
const controls = [
  '--color', 'never', '--no-heading', '--no-config', '--no-ignore-global',
  '--no-ignore-parent', '--sort', 'path', '--no-mmap',
]

function fixture(t, files) {
  const root = fs.mkdtempSync(path.join(path.dirname(entry), '.test-'))
  t.after(() => fs.rmSync(root, { force: true, recursive: true }))
  for (const [name, contents] of Object.entries(files)) {
    const filename = path.join(root, name)
    fs.mkdirSync(path.dirname(filename), { recursive: true })
    fs.writeFileSync(filename, contents)
  }
  return root
}

function invoke(args, { cwd = path.dirname(entry), input = '' } = {}) {
  const run = spawnSync(process.execPath, [entry, ...controls, ...args], {
    cwd, input, encoding: 'utf8', timeout: 5_000,
  })
  assert.ifError(run.error)
  assert.equal(run.signal, null)
  return { status: run.status, stdout: run.stdout, stderr: run.stderr }
}

function check(args, output, config = {}, status = 0) {
  assert.deepEqual(invoke(args, config), { status, stdout: output, stderr: '' })
}

function checkError(args, config = {}) {
  const actual = invoke(args, config)
  assert.equal(actual.status, 2)
  assert.equal(actual.stdout, '')
  assert.notEqual(actual.stderr, '')
}

test('searches explicit files and recursively sorts discovered paths', (t) => {
  const cwd = fixture(t, {
    'a/b.txt': 'foo foo\nbar\nfoo',
    'a.txt': 'foo!\n',
    'z.txt': 'xfoo\n',
  })
  check(['foo', 'a/b.txt'], 'foo foo\nfoo\n', { cwd })
  check(['foo', '.'], './a/b.txt:foo foo\n./a/b.txt:foo\n./a.txt:foo!\n./z.txt:xfoo\n', { cwd })
  check(['foo', 'z.txt', 'a.txt'], 'z.txt:xfoo\na.txt:foo!\n', { cwd })
  check(['-H', 'foo', 'a.txt'], 'a.txt:foo!\n', { cwd })
  check(['-I', 'foo', 'z.txt', 'a.txt'], 'xfoo\nfoo!\n', { cwd })
})

test('supports anchors, alternation, groups, ranges and quantified expressions', () => {
  check(['^(fo+|ba[rz]){1,2}$'], 'foo\nbazbar\n', {
    input: 'afoo\nfoo\nbazbar\nbax\nbarbazfoo\n',
  })
  check(['^a{2}{2}$'], 'aaaa\n', { input: 'a\naa\naaa\naaaa\naaaaaaaa\n' })
  check(['^(ab){2}{1,2}$'], 'abab\nabababab\n', { input: 'ab\nabab\nababab\nabababab\n' })
  check(['^(?<name>ab)+$'], 'abab\n', { input: 'abab\na\n' })
})

test('matches Unicode decimal digits, word characters, and Greek script', () => {
  check(['-o', '\\d'], '2\n٢\n', { input: '2 ٢ ²\n' })
  check(['-o', '\\p{Greek}+'], 'Ελληνικά\n', { input: 'lat Ελληνικά ²\n' })
  check(['-ox', '\\w+'], 'a\u0301١\u203f\u200c\u200d\n', { input: 'a\u0301١\u203f\u200c\u200d\n²\n' })
  check(['^a.b$'], 'a\u2028b\n', { input: 'a\u2028b\nab\n' })
})

test('composes case-insensitive, whole-line, inversion and Unicode word filters', () => {
  const input = 'cat\nCaT\nbobcat\ncat!\n猫cat\n\u200ccat\ncat\u200d\n'
  check(['-w', 'cat'], 'cat\ncat!\n', { input })
  check(['-iwx', 'cat'], 'cat\nCaT\n', { input })
  check(['-iwo', 'cat'], 'cat\nCaT\ncat\n', { input })
  check(['-ivx', 'cat'], 'bobcat\ncat!\n猫cat\n\u200ccat\ncat\u200d\n', { input })
  check(['\\bcat\\b'], 'cat\ncat!\n', { input })
})

test('uses literal and repeated patterns, preserves alternative order and honors --', () => {
  check(['-oFe', 'a.b', '-e', '-x'], 'a.b\n-x\n', { input: 'axb a.b -x\n' })
  check(['-o', '-e', 'a', '-e', 'ab'], 'a\n', { input: 'ab\n' })
  check(['-o', '-e', 'ab', '-e', 'a'], 'ab\n', { input: 'ab\n' })
  check(['--', '-x'], 'prefix -x\n', { input: 'prefix -x\nx\n' })
  check(['-e', 'later', '-e', 'first', '-o'], 'first\nlater\n', { input: 'first later\n' })
})

test('prints nonempty substrings, repeats line numbers and preserves inverted lines', () => {
  check(['-on', 'a*'], '1:aa\n1:a\n', { input: 'aa ba\nbbb\n' })
  check(['-o', '^'], '', { input: 'first\n' })
  check(['-vo', 'a'], 'only b\n\n', { input: 'has a\nonly b\n\n' })
  check(['-on', '\\p{Greek}+'], '1:ζ\n1:β\n', { input: 'ζ β\n' })
})

test('counts selected lines and supports both file selection modes', (t) => {
  const cwd = fixture(t, { 'a.txt': 'a a\nb\nax\n', 'b.txt': 'bbb\n', 'c.txt': '' })
  check(['-c', 'a', 'a.txt'], '2\n', { cwd })
  check(['-Hco', 'a', '.'], './a.txt:2\n', { cwd })
  check(['-vc', 'a', '.'], './a.txt:1\n./b.txt:1\n', { cwd })
  check(['-l', 'a', '.'], './a.txt\n', { cwd })
  check(['--files-without-match', 'a', '.'], './b.txt\n./c.txt\n', { cwd })
  check(['-c', 'zzz', '.'], '', { cwd }, 1)
})

test('merges context within files and separates disjoint groups across files', (t) => {
  const cwd = fixture(t, {
    'a': 'one\nhit 2\nthree\nhit 4\nfive\nsix\nseven\nhit 8\nnine\n',
    'b': 'one\nhit 2\nthree',
  })
  check(['-nC1', 'hit', 'a', 'b'], [
    'a-1-one', 'a:2:hit 2', 'a-3-three', 'a:4:hit 4', 'a-5-five',
    '--', 'a-7-seven', 'a:8:hit 8', 'a-9-nine',
    '--', 'b-1-one', 'b:2:hit 2', 'b-3-three', '',
  ].join('\n'), { cwd })
  check(['-B', '1', 'hit', 'b'], 'one\nhit 2\n', { cwd })
})

test('explicit context sides override -C regardless of order, with substring output', () => {
  const input = 'zero\none\ntwo\nhit hit\nfour\nfive\nsix\n'
  check(['-A', '1', '-C', '2', '-no', 'hit'], '2-one\n3-two\n4:hit\n4:hit\n5-four\n', { input })
  check(['-B0', '-C2', '-A1', 'hit'], 'hit hit\nfour\n', { input })
  check(['-C2', '-B0', '-A1', 'hit'], 'hit hit\nfour\n', { input })
})

test('uses stdin by default and as an explicit operand, with byte-preserving LF output', (t) => {
  const cwd = fixture(t, { 'disk.txt': 'é disk\n' })
  check(['-n', 'é'], '1:é stream\r\n2:é last\r\n', { cwd, input: 'é stream\r\né last\r' })
  check(['-H', 'é', '-'], '<stdin>:é stream\n', { cwd, input: 'é stream' })
  check(['é', 'disk.txt', '-'], 'disk.txt:é disk\n<stdin>:é stream\n', { cwd, input: 'é stream' })
  check(['^$'], '', { cwd }, 1)
  check(['^$'], '\n', { cwd, input: '\n' })
  check(['-a', 'é'], 'é\0stream\n', { input: 'é\0stream' })
})

test('skips recursively encountered NUL files by default and preserves them under -a', (t) => {
  const cwd = fixture(t, { 'binary': 'hit\0present\n', 'plain': 'hit\n' })
  check(['hit', '.'], './plain:hit\n', { cwd })
  check(['-a', 'hit', '.'], './binary:hit\0present\n./plain:hit\n', { cwd })
})

test('handles hidden paths and explicit hidden or ignored operands', (t) => {
  const cwd = fixture(t, {
    '.ignore': 'ignored.txt\n',
    '.hidden.txt': 'hit',
    '.git/regular': 'hit',
    'ignored.txt': 'hit',
    'plain.txt': 'hit',
  })
  check(['hit', '.'], './plain.txt:hit\n', { cwd })
  check(['--hidden', 'hit', '.'], './.git/regular:hit\n./.hidden.txt:hit\n./plain.txt:hit\n', { cwd })
  check(['--no-ignore', 'hit', '.'], './ignored.txt:hit\n./plain.txt:hit\n', { cwd })
  check(['hit', '.hidden.txt', 'ignored.txt'], '.hidden.txt:hit\nignored.txt:hit\n', { cwd })
  check(['-g', 'ignored.txt', 'hit', '.'], './ignored.txt:hit\n', { cwd })
})

test('processes escaped ignore markers, trailing spaces and negation', (t) => {
  const cwd = fixture(t, {
    '.ignore': 'trimmed   \n\\#hash\n\\!bang\nliteral\\ \n*.txt\n!keep.txt\n',
    'trimmed': 'hit',
    'trimmed ': 'hit',
    '#hash': 'hit',
    '!bang': 'hit',
    'literal ': 'hit',
    'literal': 'hit',
    'keep.txt': 'hit',
    'remove.txt': 'hit',
  })
  check(['hit', '.'], './keep.txt:hit\n./literal:hit\n./trimmed :hit\n', { cwd })
})

test('activates descendant repositories locally and prioritizes .ignore across levels', (t) => {
  const cwd = fixture(t, {
    '.ignore': '*.tmp\n!keep.txt\n',
    '.gitignore': 'outside.txt\n',
    'outside.txt': 'hit',
    'repo/.git/marker': '',
    'repo/.gitignore': '*.txt\n',
    'repo/remove.txt': 'hit',
    'repo/sub/.gitignore': '!revive.tmp\n',
    'repo/sub/keep.txt': 'hit',
    'repo/sub/revive.tmp': 'hit',
    'sibling/.gitignore': 'visible.txt\n',
    'sibling/visible.txt': 'hit',
  })
  check(['hit', '.'], './outside.txt:hit\n./repo/sub/keep.txt:hit\n./sibling/visible.txt:hit\n', { cwd })
})

test('supports recursive globs, exclusions, directory pruning and root-relative rules', (t) => {
  const cwd = fixture(t, {
    'a.txt': 'hit',
    'z.js': 'hit',
    'cache/item.txt': 'hit',
    'sub/a.txt': 'hit',
    'sub/cache/item.txt': 'hit',
    'sub/ordinary': 'hit',
    'sub2/cache': 'hit',
  })
  check(['-g*.txt', '-g', '!**/cache', 'hit', '.'], './a.txt:hit\n./sub/a.txt:hit\n', { cwd })
  check(['-g', '!**/cache/', 'hit', '.'], [
    './a.txt:hit', './sub/a.txt:hit', './sub/ordinary:hit', './sub2/cache:hit', './z.js:hit', '',
  ].join('\n'), { cwd })
  check(['-g', '/a.txt', 'hit', '.'], './a.txt:hit\n', { cwd })
  check(['-g', '/a.txt', 'hit', 'sub'], 'sub/a.txt:hit\n', { cwd })
  check(['-g', '!/cache/', 'hit', '.'], [
    './a.txt:hit', './sub/a.txt:hit', './sub/cache/item.txt:hit', './sub/ordinary:hit',
    './sub2/cache:hit', './z.js:hit', '',
  ].join('\n'), { cwd })
})

test('reports regex, option and explicit path errors with status 2', (t) => {
  const cwd = fixture(t, { 'present': 'ab\n' })
  for (const regex of ['[', '(', 'a{4,1}', '*a', '(?<dup>a)(?<dup>b)']) {
    checkError([regex, 'present'], { cwd })
  }
  checkError(['-e', '(?<dup>a)', '-e', '(?P<dup>b)', 'present'], { cwd })
  checkError(['--constructor', 'ab', 'present'], { cwd })
  checkError(['--unknown', 'ab', 'present'], { cwd })
  checkError(['-C', 'NaN', 'ab', 'present'], { cwd })
  checkError(['ab', 'absent'], { cwd })
})

test('quiet mode suppresses stdout and stops before accessing later operands', (t) => {
  const cwd = fixture(t, { 'present': 'ab\n' })
  check(['-q', 'ab', 'present', 'absent'], '', { cwd })
  check(['-q', 'no', 'present'], '', { cwd }, 1)
  checkError(['-q', 'no', 'present', 'absent'], { cwd })
  check(['-q', 'ab'], '', { input: 'ab\n' })
  check(['zz', 'present'], '', { cwd }, 1)
})
