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

test('a sentence does not end inside a quotation, inside a word or before a small letter', () => {
  const first = {
    'Typing `undo!` no longer deletes the saved file. It has a test.': 'Typing `undo!` no longer deletes the saved file.',
    'The question "Overwrite the file?" is no longer asked when --yes is given. X': 'The question "Overwrite the file?" is no longer asked when --yes is given.',
    'See https://a.b/c?d=e. Next': 'See https://a.b/c?d=e.',
    'The "Stop! Now" button works. Next': 'The "Stop! Now" button works.',
    'Prints \u201cDone. Bye\u201d at the end. Next': 'Prints \u201cDone. Bye\u201d at the end.',
    'Adds a wait... then tries again. Next': 'Adds a wait... then tries again.',
    'It now says "Done." Then it stops.': 'It now says "Done."',
    'Asks "Sure?" `yes` goes on. Next': 'Asks "Sure?" `yes` goes on.',
    // These scripts put no space before a mark.
    '修复`foo()`后的错误。然后更新`bar`函数。最后测试。': '修复`foo()`后的错误。',
    '修正`parse()`の戻り値。次に`bar`を更新。': '修正`parse()`の戻り値。',
    '输入`undo! Now`后不再删除。测试通过。': '输入`undo! Now`后不再删除。',
    // The quote marks in these Hebrew words are not a pair.
    'צה"ל נכנס. ארה"ב יצאה. סוף.': 'צה"ל נכנס.',
    // A mark without its pair encloses nothing.
    'Renames `foo to bar. Then `baz` works. End': 'Renames `foo to bar.',
    'Cuts a 5" pipe. Then a 6" pipe. End': 'Cuts a 5" pipe.',
  };
  for (const [text, sentence] of Object.entries(first)) assert.equal(firstSentence(text), sentence);
  for (const mark of ['`', '"', '\u201c']) assert.equal(firstSentence('Adds ' + mark + 'one. ' + 'More text follows. '.repeat(20) + 'The end' + mark), 'Adds ' + mark + 'one.');
  assert.equal(shorten('Typing `undo! Now` works. ' + 'More '.repeat(20), 40), 'Typing `undo! Now` works.');
});

test('text keeps its letters and joiners and loses what a terminal would obey', () => {
  assert.equal(oneLine('a\u001b[31mb\u202ec\u200dd'), 'ab c\u200dd');
  assert.equal(fileName('caf\u00e9 1.txt'), 'caf\u00e9 1.txt');
  assert.equal(fileName('a   Next: b'), '"a \\u0020\\u0020Next: b"');
  assert.equal(fileName('a\u202eb'), '"a\\u202eb"');
});
