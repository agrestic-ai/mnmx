import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

const cli = fileURLToPath(new URL('../index.mjs', import.meta.url));
const controls = ['--no-config', '--no-ignore-global', '--no-ignore-parent',
  '--no-mmap', '--no-heading', '--color', 'never', '--sort', 'path'];

function fixture(t, files = {}) {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'grep-compat-'));
  t.after(() => fs.rmSync(cwd, { recursive: true, force: true }));
  for (const [relative, contents] of Object.entries(files)) {
    const filename = path.join(cwd, relative);
    if (contents === null) fs.mkdirSync(filename, { recursive: true });
    else {
      fs.mkdirSync(path.dirname(filename), { recursive: true });
      fs.writeFileSync(filename, contents);
    }
  }
  return cwd;
}

function verify(result, expected, status = 0) {
  assert.ifError(result.error);
  assert.equal(result.signal, null);
  assert.equal(result.status, status, String(result.stderr));
  assert.deepEqual(result.stdout, Buffer.from(expected));
  if (status === 2) assert.ok(result.stderr.length, 'expected a diagnostic');
  else assert.deepEqual(result.stderr, Buffer.alloc(0));
}

function check(cwd, args, expected, { input = '', status = 0, flags = controls } = {}) {
  verify(spawnSync(process.execPath, [cli, ...flags, ...args], { cwd, input }), expected, status);
}

test('regex grammar and LF-delimited matching preserve CR and unterminated lines', t => {
  const cwd = fixture(t, {
    'a.txt': 'bad\n(cat9) dog\r\ncat2 dog\ncat33 dog\nbad\ncat5 dog\r',
    'z.txt': 'zz cat4 dog\ncat7 dog',
  });
  check(cwd, ['-n', '^\\(?(cat|fox)[0-9]{1,2}\\)? dog\\r?$', '.'],
    './a.txt:2:(cat9) dog\r\n./a.txt:3:cat2 dog\n./a.txt:4:cat33 dog\n./a.txt:6:cat5 dog\r\n./z.txt:2:cat7 dog\n');
  check(cwd, ['^cat2 dog$', 'a.txt'], 'cat2 dog\n');
});

test('Unicode classes, script properties, Unicode boundaries, and LF-only dot', t => {
  const cwd = fixture(t);
  check(cwd, ['-o', '\\d'], '2\n٢\n', { input: '2٢²' });
  check(cwd, ['-ox', '\\w+'], 'न\u093e٢_\u200c\u200d\n', { input: 'न\u093e٢_\u200c\u200d\n²\n' });
  check(cwd, ['-o', '\\p{Greek}+'], 'Γα\nβ\n', { input: 'ΓαC β́\n' });
  check(cwd, ['-o', 'a.b'], 'a\u2028b\na\rb\n', { input: 'a\u2028b\na\rb' });
  check(cwd, ['-wo', 'cat'], 'cat\ncat\n', { input: 'cat \u200ccat cat\u200d écat cat.\n' });
  check(cwd, ['-o', '\\bcat\\b'], 'cat\ncat\n', { input: 'cat \u200ccat cat\u200d écat cat.\n' });
  check(cwd, ['-o', '[\\p{L}&&[^a-z]]+'], 'Ω\n漢\n', { input: 'xΩx漢x' });
});

test('a leading closing bracket is a literal class member', t => {
  const cwd = fixture(t);
  const input = ']\n^\na\nb\n';
  check(cwd, ['^[]a]$'], ']\na\n', { input });
  check(cwd, ['^[]]$'], ']\n', { input });
  check(cwd, ['^[^]a]$'], '^\nb\n', { input });
  check(cwd, ['^[]-a]$'], ']\n^\na\n', { input });
  check(cwd, ['^[[]a]&&[^a]]$'], ']\n', { input });
  check(cwd, ['(?x)^ [ ] a ] $'], ']\na\n', { input });
  check(cwd, ['^[]$'], '', { input, status: 2 });
  check(cwd, ['^[a&&]$'], '', { input, status: 2 });
});

test('consecutive quantifiers apply to the preceding quantified atom', t => {
  const cwd = fixture(t);
  check(cwd, ['^a{2}{2}$'], 'aaaa\n', { input: 'aa\naaaa\naaaaaa\n' });
  check(cwd, ['^x(ab){2}{2}y$'], 'xababababy\n', { input: 'xababababy\nxababy\n' });
  check(cwd, ['^a{2}{2}{2}$'], 'aaaaaaaa\n', { input: 'aaaa\naaaaaaaa\n' });
  check(cwd, ['^(a|{2}{2})$'], '', { input: 'a\n', status: 2 });
});

test('capture names must be unique across the compiled patterns', t => {
  const cwd = fixture(t);
  check(cwd, ['^(?<dup>a)(?<dup>b)$'], '', { input: 'ab\n', status: 2 });
  check(cwd, ['^(?P<dup>a)|(?<dup>b)$'], '', { input: 'b\n', status: 2 });
  check(cwd, ['^(?<first>a)(?P<second>b)$'], 'ab\n', { input: 'ab\nba\n' });
  check(cwd, ['-e', '^(?<same>a)$', '-e', '^(?<same>b)$'], '', { input: 'a\nb\nc\n', status: 2 });
  check(cwd, ['-e', '^(?<first>a)$', '-e', '^(?<second>b)$'], 'a\nb\n', { input: 'a\nb\nc\n' });
});

test('case, word, whole-line and inverted selection compose', t => {
  const cwd = fixture(t);
  const input = 'Cat\ncat\ncat.\ncatfish\n猫cat\n';
  check(cwd, ['-iwx', 'cat'], 'Cat\ncat\n', { input });
  check(cwd, ['-ivxo', 'cat'], 'cat.\ncatfish\n猫cat\n', { input });
  check(cwd, ['-w', 'cat'], 'cat\ncat.\n', { input });
  check(cwd, ['-i', 'é'], 'É\n', { input: 'É\n' });
  check(cwd, ['-o', 'a(?i)b|c'], 'aB\nC\n', { input: 'aB C A' });
});

test('literal patterns, ordered -e alternatives, empty matches and argument termination', t => {
  const cwd = fixture(t, { 'x.txt': '-a\nab\na.b aab\n' });
  check(cwd, ['-Fo', '-ea.b', 'x.txt'], 'a.b\n');
  check(cwd, ['-o', '-e', 'a', '--regexp=ab', 'x.txt'], 'a\na\na\na\na\n');
  check(cwd, ['-o', '-eab', '-ea', 'x.txt'], 'a\nab\na\na\nab\n');
  check(cwd, ['--', '-a', 'x.txt'], '-a\n');
  check(cwd, ['-o', 'z*'], '', { input: 'xy\n' });
  check(cwd, ['-o', 'z*'], 'zz\nz\n', { input: '😀zz xyz' });
  check(cwd, ['-e', ''], '\n', { input: '\n' });
});

test('line counts and path output, order of explicit operands and filename switches', t => {
  const cwd = fixture(t, {
    'a.txt': 'hit hit\nmiss\n',
    'z.txt': 'hit\nhit\n',
    'none.txt': 'miss\n',
    'empty.txt': '',
    'sub/b.txt': 'hit\n',
  });
  check(cwd, ['-nc', 'hit', 'z.txt', 'none.txt', 'a.txt'], 'z.txt:2\na.txt:1\n');
  check(cwd, ['-vc', 'hit', 'a.txt', 'z.txt'], 'a.txt:1\n');
  check(cwd, ['-l', 'hit', 'z.txt', 'a.txt'], 'z.txt\na.txt\n');
  check(cwd, ['--files-without-match', 'hit', 'z.txt', 'none.txt', 'empty.txt'], 'none.txt\nempty.txt\n');
  check(cwd, ['-Hn', 'hit', 'a.txt'], 'a.txt:1:hit hit\n');
  check(cwd, ['-In', 'hit', 'a.txt', 'z.txt'], '1:hit hit\n1:hit\n2:hit\n');
  check(cwd, ['-n', 'hit', 'z.txt', 'sub', 'a.txt'], 'z.txt:1:hit\nz.txt:2:hit\nsub/b.txt:1:hit\na.txt:1:hit hit\n');
});

test('context merges adjacent ranges and separates disjoint groups within and across files', t => {
  const cwd = fixture(t, {
    'a.txt': 'one\nbefore\nhit hit\nnear\nhit\nend\nskip\nbefore\nhit\nend',
    'b.txt': 'head\nhit\ntail\n',
  });
  check(cwd, ['-onC1', 'hit', 'a.txt', 'b.txt'],
    'a.txt-2-before\na.txt:3:hit\na.txt:3:hit\na.txt-4-near\na.txt:5:hit\na.txt-6-end\n--\n' +
    'a.txt-8-before\na.txt:9:hit\na.txt-10-end\n--\nb.txt-1-head\nb.txt:2:hit\nb.txt-3-tail\n');
  const input = '1\n2\n3\nhit\n5\n6\n7\n';
  check(cwd, ['-A', '1', '-C', '2', 'hit'], '2\n3\nhit\n5\n', { input });
  check(cwd, ['-B0', '-C2', '-A1', 'hit'], 'hit\n5\n', { input });
  check(cwd, ['-C2', '-B0', '-A1', 'hit'], 'hit\n5\n', { input });
});

test('ignore hierarchy, command-line overrides, escaped markers and explicit files', t => {
  const cwd = fixture(t, {
    '.git': null,
    '.ignore': '# ignore\nblocked.txt   \n\\#tag.txt\n\\!bang.txt\nwith\\ \n!allow.txt\n',
    '.gitignore': 'git.txt\n',
    '.hidden.txt': 'hit\n',
    '.git/private': 'hit\n',
    '#tag.txt': 'hit\n',
    '!bang.txt': 'hit\n',
    'blocked.txt': 'hit\n',
    'with ': 'hit\n',
    'git.txt': 'hit\n',
    'keep.txt': 'hit\n',
    'sub/.gitignore': '!blocked.txt\nallow.txt\n',
    'sub/blocked.txt': 'hit\n',
    'sub/allow.txt': 'hit\n',
  });
  check(cwd, ['-l', 'hit', '.'], './keep.txt\n./sub/allow.txt\n');
  check(cwd, ['--hidden', '-l', 'hit', '.'], './.git/private\n./.hidden.txt\n./keep.txt\n./sub/allow.txt\n');
  check(cwd, ['-l', '-g', 'blocked.txt', 'hit', '.'], './blocked.txt\n./sub/blocked.txt\n');
  check(cwd, ['-l', '--no-ignore', '-g', '*.txt', 'hit', '.'],
    './!bang.txt\n./#tag.txt\n./.hidden.txt\n./blocked.txt\n./git.txt\n./keep.txt\n./sub/allow.txt\n./sub/blocked.txt\n');
  check(cwd, ['hit', '.hidden.txt'], 'hit\n');
  check(cwd, ['-l', '-g', '!blocked.txt', 'hit', 'blocked.txt'], 'blocked.txt\n');
});

test('glob rooting, directory-only pruning and nested Git activation', t => {
  const cwd = fixture(t, {
    '.gitignore': 'ghost.txt\n',
    'ghost.txt': 'hit\n',
    'cache/t.txt': 'hit\n',
    'sub/cache/t.txt': 'hit\n',
    'sub/ghost.txt': 'hit\n',
    'sub/top.txt': 'hit\n',
    'top.txt': 'hit\n',
    'repo/.git': 'gitdir: /somewhere\n',
    'repo/.gitignore': 'ghost.txt\n',
    'repo/ghost.txt': 'hit\n',
    'repo/keep.md': 'hit\n',
    'regular/cache': 'hit\n',
  });
  check(cwd, ['-l', '-g', '!**/cache/', 'hit', '.'],
    './ghost.txt\n./regular/cache\n./repo/keep.md\n./sub/ghost.txt\n./sub/top.txt\n./top.txt\n');
  check(cwd, ['-l', '-g', '!**/cache', 'hit', '.'],
    './ghost.txt\n./repo/keep.md\n./sub/ghost.txt\n./sub/top.txt\n./top.txt\n');
  check(cwd, ['-l', '-g', '/top.txt', 'hit', '.'], './top.txt\n');
  check(cwd, ['-l', '-g', 'top.txt', 'hit', '.'], './sub/top.txt\n./top.txt\n');
  check(cwd, ['-l', '-g', 'top.txt', '-g', '!/top.txt', 'hit', '.'], './sub/top.txt\n');
  check(cwd, ['-l', '-g', '*.{txt,md}', '-g', '!**/ghost.txt', '-g', '!**/cache', 'hit', '.'],
    './repo/keep.md\n./sub/top.txt\n./top.txt\n');
});

test('stdin modes and binary handling preserve bytes under -a', t => {
  const cwd = fixture(t, { 'binary': 'hit\0é\nother', 'text': 'hit\n' });
  check(cwd, ['-Hn', 'hit'], '<stdin>:1:hit\n', { input: 'hit' });
  check(cwd, ['-Hn', 'hit', '-'], '<stdin>:2:hit\n', { input: 'miss\nhit' });
  check(cwd, ['-v', 'hit'], '', { status: 1 });
  check(cwd, ['hit', '.'], './text:hit\n');
  check(cwd, ['-a', 'hit', '.'], './binary:hit\0é\n./text:hit\n');
  check(cwd, ['-a', 'hit', '-'], 'hit\0é\n', { input: 'hit\0é' });
});

test('terminal stdin starts implicit traversal without an explicit-dot prefix', t => {
  const cwd = fixture(t, { 'sub/x': 'hit\n', 'x': 'hit\n' });
  const helper = [
    'import os, pty, subprocess, sys',
    'master, slave = pty.openpty()',
    'p = subprocess.run(sys.argv[1:], stdin=slave, capture_output=True)',
    'os.close(slave)',
    'os.close(master)',
    'sys.stdout.buffer.write(p.stdout)',
    'sys.stderr.buffer.write(p.stderr)',
    'sys.exit(p.returncode)',
  ].join('\n');
  const result = spawnSync('python3', ['-c', helper, process.execPath, cli, ...controls, 'hit'], { cwd });
  verify(result, 'sub/x:hit\nx:hit\n');
  check(cwd, ['hit', '.'], './sub/x:hit\n./x:hit\n');
});

test('status, validation and quiet short-circuiting', t => {
  const cwd = fixture(t, { 'good': 'hit\n', 'bad': 'miss\n' });
  check(cwd, ['hit', 'bad'], '', { status: 1 });
  check(cwd, ['hit', 'missing'], '', { status: 2 });
  check(cwd, ['hit', 'good', 'missing'], 'good:hit\n', { status: 2 });
  check(cwd, ['(', 'good'], '', { status: 2 });
  check(cwd, ['[z-a]', 'good'], '', { status: 2 });
  check(cwd, ['-C', '-1', 'hit', 'good'], '', { status: 2 });
  check(cwd, ['--constructor', 'hit', 'good'], '', { status: 2 });
  check(cwd, ['--bogus', 'hit', 'good'], '', { status: 2 });
  check(cwd, ['-q', 'hit', 'good', 'missing'], '');
  check(cwd, ['-q', 'hit', 'bad'], '', { status: 1 });
  check(cwd, ['-q', 'hit', 'bad', 'missing'], '', { status: 2 });
});
