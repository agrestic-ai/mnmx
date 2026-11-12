import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const cli = path.join(here, 'index.mjs');
const harness = [
  '--color', 'never', '--no-heading', '--no-config', '--no-ignore-global',
  '--no-ignore-parent', '--sort', 'path', '--no-mmap',
];

function fixtures(t, files = {}) {
  const cwd = fs.mkdtempSync(path.join(here, '.test-fixture-'));
  t.after(() => fs.rmSync(cwd, { recursive: true, force: true }));
  for (const [name, value] of Object.entries(files)) {
    const file = path.join(cwd, name);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, value);
  }
  return cwd;
}

function run(cwd, args, input = '') {
  const result = spawnSync(process.execPath, [cli, ...harness, ...args], {
    cwd, input, encoding: 'utf8', timeout: 5000,
  });
  assert.ifError(result.error);
  return result;
}

function verify(cwd, args, status, stdout, input = '') {
  const result = run(cwd, args, input);
  assert.equal(result.status, status, args.join(' ') + '\n' + result.stderr);
  assert.equal(result.stdout, stdout);
  if (status === 2) assert.notEqual(result.stderr, '');
  else assert.equal(result.stderr, '');
}

test('regex search selects each complete line once and adds LF at EOF', t => {
  const cwd = fixtures(t, { 'a.txt': 'ax ax\ncat\ncatt\nax', 'sub/b.txt': 'cat\n' });
  verify(cwd, ['^((a[x ]+)+|ca(t){1})$', '.'], 0,
    './a.txt:ax ax\n./a.txt:cat\n./a.txt:ax\n./sub/b.txt:cat\n');
  verify(cwd, ['ax', 'a.txt'], 0, 'ax ax\nax\n');
  verify(cwd, ['does-not-exist', 'a.txt'], 1, '');
});

test('Unicode character properties, shorthands and dot', t => {
  const cwd = fixtures(t);
  verify(cwd, ['-o', '\\d+'], 0, '2\n٢\n', '2 ٢ ²\n');
  verify(cwd, ['-o', '\\w+'], 0, 'π\u0301\u200c\u200d‿٢\n', 'π\u0301\u200c\u200d‿٢ ²\n');
  verify(cwd, ['-o', '\\p{Greek}+'], 0, 'αβ\n', 'latin αβ 日\n');
  verify(cwd, ['^a.b$'], 0, 'a\u2028b\n', 'a\u2028b\nab\n');
  verify(cwd, ['-o', '[[a-z]&&[^aeiou]]+'], 0, 'bcd\nfg\n', 'bcdaefg\n');
  verify(cwd, ['-o', '[[:digit:]]+'], 0, '23\n', '٢ 23 x\n');
});

test('case, word, whole-line and inversion compose', t => {
  const cwd = fixtures(t);
  const input = 'cat\nCAT\na cat!\ncatapult\nécat\ncat\u200c\n\u200dcat\nbobcat\n';
  verify(cwd, ['-iw', 'cat'], 0, 'cat\nCAT\na cat!\n', input);
  verify(cwd, ['-ixw', 'cat'], 0, 'cat\nCAT\n', input);
  verify(cwd, ['-ixwv', 'cat'], 0, 'a cat!\ncatapult\nécat\ncat\u200c\n\u200dcat\nbobcat\n', input);
  verify(cwd, ['\\bcat\\b'], 0, 'cat\na cat!\n', input);
  verify(cwd, ['(?i:cat)X'], 0, 'CATX\n', 'CATX\ncatx\n');
});

test('fixed patterns, repeated expressions, same-offset alternatives and --', t => {
  const cwd = fixtures(t, { 'one.txt': 'a.b\nabc\nab\n-dash\nc+d\n' });
  verify(cwd, ['-F', '-e', 'a.b', '-ec+d', 'one.txt'], 0, 'a.b\nc+d\n');
  verify(cwd, ['-o', '-e', 'a', '-e', 'ab', 'one.txt'], 0, 'a\na\na\na\n');
  verify(cwd, ['-o', '-e', 'ab', '-e', 'a', 'one.txt'], 0, 'a\nab\nab\na\n');
  verify(cwd, ['--', '-dash', 'one.txt'], 0, '-dash\n');
  verify(cwd, ['-o', 'a*'], 0, 'aaa\n', 'z aaaz\n');
  verify(cwd, ['-o', '^'], 0, '', 'content\n');
});

test('path, line number, count, list and substring output modes', t => {
  const cwd = fixtures(t, { 'a': 'cat cat\nbob\n', 'b': 'cat\ncat\n', 'z': 'bob\n' });
  verify(cwd, ['-n', 'cat', 'b', 'a'], 0, 'b:1:cat\nb:2:cat\na:1:cat cat\n');
  verify(cwd, ['-In', 'cat', 'b', 'a'], 0, '1:cat\n2:cat\n1:cat cat\n');
  verify(cwd, ['-Hno', 'cat', 'a'], 0, 'a:1:cat\na:1:cat\n');
  verify(cwd, ['-c', 'cat', 'b', 'a', 'z'], 0, 'b:2\na:1\n');
  verify(cwd, ['-cv', 'cat', 'b', 'a', 'z'], 0, 'a:1\nz:1\n');
  verify(cwd, ['-l', 'cat', 'b', 'a', 'z'], 0, 'b\na\n');
  verify(cwd, ['--files-without-match', 'cat', 'b', 'a', 'z'], 0, 'z\n');
  verify(cwd, ['-vo', 'cat', 'a'], 0, 'bob\n');
});

test('terminal input defaults to traversal without the explicit dot prefix', t => {
  const cwd = fixtures(t, { 'b': 'needle\n', 'a': 'needle\n' });
  const driver = [
    'import os, pty, subprocess, sys',
    'master, slave = pty.openpty()',
    'try:',
    '    result = subprocess.run(sys.argv[1:], stdin=slave, timeout=4)',
    'finally:',
    '    os.close(master)',
    '    os.close(slave)',
    'sys.exit(result.returncode)',
  ].join('\n');
  const result = spawnSync('python3', ['-c', driver, process.execPath, cli, ...harness, 'needle'], {
    cwd, encoding: 'utf8', timeout: 5000,
  });
  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout, 'a:needle\nb:needle\n');
});

test('sort orders discovered full paths while preserving explicit operands', t => {
  const cwd = fixtures(t, { 'nested/f': 'x', 'nested-1': 'x', 'z': 'x' });
  verify(cwd, ['x', 'z', '.'], 0, 'z:x\n./nested-1:x\n./nested/f:x\n./z:x\n');
  verify(cwd, ['x', 'nested'], 0, 'nested/f:x\n');
});

test('CR bytes are preserved, anchors still see LF-delimited lines', t => {
  const cwd = fixtures(t, { 'carriage': 'x\r\ny\r', 'unicode': 'x\u2028\n' });
  verify(cwd, ['x|y', 'carriage'], 0, 'x\r\ny\r\n');
  verify(cwd, ['^x$', 'carriage'], 1, '');
  verify(cwd, ['^x\\r$', 'carriage'], 0, 'x\r\n');
  verify(cwd, ['^x$', 'unicode'], 1, '');
});

test('context merges, uses correct delimiters and separates disjoint files', t => {
  const cwd = fixtures(t, {
    'first': '1\n2\nhit hit\n4\nhit\n6\n7\n8\nhit\n10\n',
    'second': 'a\nb\nhit\nc\n',
  });
  verify(cwd, ['-C1', '-n', 'hit', 'first'], 0,
    '2-2\n3:hit hit\n4-4\n5:hit\n6-6\n--\n8-8\n9:hit\n10-10\n');
  verify(cwd, ['-o', '-n', '-A', '1', '-C', '2', 'hit', 'first', 'second'], 0,
    'first-1-1\nfirst-2-2\nfirst:3:hit\nfirst:3:hit\nfirst-4-4\nfirst:5:hit\nfirst-6-6\n' +
    'first-7-7\nfirst-8-8\nfirst:9:hit\nfirst-10-10\n--\nsecond-1-a\nsecond-2-b\nsecond:3:hit\nsecond-4-c\n');
  verify(cwd, ['-C2', '-A0', '-B1', 'hit', 'second'], 0, 'b\nhit\n');
});

test('recursive filtering and explicit operands', t => {
  const cwd = fixtures(t, {
    '.ignore': '*.tmp   \n\\#secret\n\\!secret\nsub/skip/\n',
    '.hidden': 'hit\n', 'sub/a.tmp': 'hit\n', 'b.txt': 'hit\n',
    'sub/skip/a.txt': 'hit\n', '#secret': 'hit\n', '!secret': 'hit\n',
  });
  verify(cwd, ['hit', '.'], 0, './b.txt:hit\n');
  verify(cwd, ['--hidden', 'hit', '.'], 0, './.hidden:hit\n./b.txt:hit\n');
  verify(cwd, ['hit', 'sub/a.tmp'], 0, 'hit\n');
  verify(cwd, ['hit', '.hidden'], 0, 'hit\n');
  verify(cwd, ['-g', '*.tmp', 'hit', '.'], 0, './sub/a.tmp:hit\n');
  verify(cwd, ['--no-ignore', 'hit', '.'], 0,
    './!secret:hit\n./#secret:hit\n./b.txt:hit\n./sub/a.tmp:hit\n./sub/skip/a.txt:hit\n');
});

test('repository activation and ignore-source precedence', t => {
  const cwd = fixtures(t, {
    '.gitignore': 'ignored.txt\n',
    'outside/.gitignore': 'ignored.txt\n', 'outside/ignored.txt': 'hit\n',
    'repo/.git/internal': 'hit\n', 'repo/.gitignore': 'ignored.txt\n',
    'repo/ignored.txt': 'hit\n', 'repo/.ignore': '!keep.txt\nlose.txt\n',
    'repo/sub/.gitignore': 'keep.txt\n!lose.txt\n',
    'repo/sub/keep.txt': 'hit\n', 'repo/sub/lose.txt': 'hit\n',
  });
  verify(cwd, ['hit', '.'], 0, './outside/ignored.txt:hit\n./repo/sub/keep.txt:hit\n');
  verify(cwd, ['--hidden', 'hit', '.'], 0,
    './outside/ignored.txt:hit\n./repo/.git/internal:hit\n./repo/sub/keep.txt:hit\n');
});

test('override globs match root-relative paths and prune excluded directories', t => {
  const cwd = fixtures(t, {
    'cache/root.txt': 'hit\n', 'dir/cache/nested.txt': 'hit\n', 'plain/cache': 'hit\n',
    'x.txt': 'hit\n', 'dir/x.txt': 'hit\n', 'other.js': 'hit\n',
  });
  verify(cwd, ['-g', '**/*.txt', '-g', '!**/cache', 'hit', '.'], 0,
    './dir/x.txt:hit\n./x.txt:hit\n');
  verify(cwd, ['-g', '!**/cache/', 'hit', '.'], 0,
    './dir/x.txt:hit\n./other.js:hit\n./plain/cache:hit\n./x.txt:hit\n');
  verify(cwd, ['-g', '!/x.txt', 'hit', '.'], 0,
    './cache/root.txt:hit\n./dir/cache/nested.txt:hit\n./dir/x.txt:hit\n./other.js:hit\n./plain/cache:hit\n');
  verify(cwd, ['-g', '/x.txt', 'hit', '.'], 0, './x.txt:hit\n');
  verify(cwd, ['-g', '/x.txt', 'hit', 'dir'], 0, 'dir/x.txt:hit\n');
});

test('stdin, UTF-8 and binary data', t => {
  const cwd = fixtures(t, { 'binary': 'hit\0tail\n', 'plain': 'hit\n' });
  verify(cwd, ['-Hn', 'π'], 0, '<stdin>:2:π\n', 'x\nπ');
  verify(cwd, ['-H', 'π', '-'], 0, '<stdin>:π\n', 'π\n');
  verify(cwd, ['^$'], 1, '');
  verify(cwd, ['^$'], 0, '\n', '\n');
  verify(cwd, ['hit', '.'], 0, './plain:hit\n');
  verify(cwd, ['-a', 'hit', '.'], 0, './binary:hit\0tail\n./plain:hit\n');
  verify(cwd, ['-a', 'hit'], 0, 'hit\0tail\n', 'hit\0tail');
});

test('errors and quiet short-circuit use expected streams and statuses', t => {
  const cwd = fixtures(t, { 'one': 'hit\n' });
  verify(cwd, ['[', 'one'], 2, '');
  verify(cwd, ['--constructor', 'hit', 'one'], 2, '');
  verify(cwd, ['--toString', 'hit', 'one'], 2, '');
  verify(cwd, ['-A', '-1', 'hit', 'one'], 2, '');
  verify(cwd, ['hit', 'missing'], 2, '');
  verify(cwd, ['-q', 'hit', 'one', 'missing'], 0, '');
  verify(cwd, ['-q', 'miss', 'one'], 1, '');
  verify(cwd, ['-q', 'miss', 'one', 'missing'], 2, '');
});
