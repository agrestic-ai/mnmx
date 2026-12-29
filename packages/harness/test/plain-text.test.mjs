import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {fileName, firstSentence, oneLine, shellWord, shorten} from '../src/plain-text.mjs';

test('a path stays one word in a shell', {skip: process.platform === 'win32'}, () => {
  for (const path of ['/a/b-1', '/my app', "/it's $HOME \"q\" `touch PWN` $(id)", '/a\\b', '/caf\u00e9', '/line\nbreak\'s \u001b[2J\\']) {
    for (const shell of ['bash', 'zsh']) {
      try { execFileSync(shell, ['-c', 'true']); } catch { continue; }
      assert.equal(execFileSync(shell, ['-c', "printf '%s' " + shellWord(path)], {encoding: 'utf8'}), path, shell);
    }
    assert.doesNotMatch(shellWord(path), /\p{Cc}/u);
  }
  assert.equal(shellWord('/a/b-1'), '/a/b-1');
  assert.equal(shellWord("/it's", false), "'/it'\\''s'");
});

test('a path on Windows gets double quotes only when it needs them', () => {
  assert.equal(shellWord('C:/app/run-1', true), 'C:/app/run-1');
  assert.equal(shellWord('C:\\app\\run-1', true), '"C:\\app\\run-1"');
  assert.equal(shellWord("C:\\it's my app", true), "\"C:\\it's my app\"");
});

test('text is cut at a sentence and then at a word', () => {
  assert.equal(shorten('One two. Three\n four. Five', 22), 'One two. Three four.');
  assert.equal(shorten('One two three four', 12), 'One two...');
  assert.equal(shorten('Short', 12), 'Short');
  assert.equal(firstSentence('Use e.g. the file src/a.js. Then stop.'), 'Use e.g. the file src/a.js.');
  assert.equal(firstSentence('- Fixed\n  one\n- Fixed two'), 'Fixed one');
  assert.equal(firstSentence('# Done\n\n**Skips** `src/**/a` and b/**/c.\n'), 'Skips `src/**/a` and b/**/c.');
  assert.equal(firstSentence(''), '');
  assert.equal(firstSentence('1. Added a retry.\n2. Documented it.'), 'Added a retry.');
  assert.equal(firstSentence('- 2) Added a retry\n3) Documented it.'), 'Added a retry');
  assert.equal(firstSentence('--json works again. More'), '--json works again.');
  assert.equal(firstSentence('Update docs/cli.md (see fig. 3). Next'), 'Update docs/cli.md (see fig. 3).');
  assert.equal(firstSentence('Update docs/cli.md (see sec. B). Next'), 'Update docs/cli.md (see sec. B).');
  assert.equal(firstSentence('Dr. Smith asked for it. Next'), 'Dr. Smith asked for it.');
  assert.equal(firstSentence('Compare it vs. Node. Next'), 'Compare it vs. Node.');
  assert.equal(shorten('1. Added a retry. 2. Documented it.', 22), '1. Added a retry.');
  assert.equal(shorten('1. Added a retry to the upload', 14), '1. Added a...');
});

test('text keeps its letters and joiners and loses what a terminal would obey', () => {
  assert.equal(oneLine('a\u001b[31mb\u202ec\u200dd'), 'ab c\u200dd');
  assert.equal(fileName('caf\u00e9 1.txt'), 'caf\u00e9 1.txt');
  assert.equal(fileName('a   Next: b'), '"a \\u0020\\u0020Next: b"');
  assert.equal(fileName('a\u202eb'), '"a\\u202eb"');
});
