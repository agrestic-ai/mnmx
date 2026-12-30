// Text from agents, file names and goals, made safe to print in a terminal, a commit or a command.
import {isAbsolute, relative} from 'node:path';
import {stripVTControlCharacters} from 'node:util';

// Control characters, line separators, and marks that hide text or turn it around.
// The two joiners stay, because Persian words and some emoji need them.
const unsafe = /(?![\u200c\u200d])[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu;
// A long gap can push text to the next line of a terminal.
const unclear = new RegExp(unsafe.source+'|(?<=\\s)\\s','gu');

export const printable = text => String(text).replace(unsafe,' ');
export const oneLine = text => printable(stripVTControlCharacters(String(text))).replace(/\s+/g,' ').trim();

/** A file name as it is, or in quotes with its unsafe characters written as codes. */
export function fileName(name) {
  const escaped = name.replace(unclear,c => '\\u'+c.codePointAt(0).toString(16).padStart(4,'0'));
  return escaped === name ? name : '"'+escaped+'"';
}

/** The person's file, as they would type it from where they are. */
export function ownFile(file) {
  const path = relative(process.cwd(),file);
  return fileName(path.startsWith('..') || isAbsolute(path) ? file : path);
}

/** A path as one word of a shell command. */
export function shellWord(path, windows = process.platform === 'win32') {
  if (/^[\w./:-]+$/.test(path)) return path;
  // Git Bash reads a bare backslash as an escape.
  if (windows) return '"'+printable(path)+'"';
  if (printable(path) === path) return "'"+path.replaceAll("'","'\\''")+"'";
  const code = c => [...Buffer.from(c)].map(byte => '\\'+byte.toString(8).padStart(3,'0')).join('');
  return "$'"+path.replace(/[\\']/g,'\\$&').replace(unsafe,code)+"'";
}

// Without the headings at the top and without bold marks.
const plain = text => String(text).replace(/^(\s*#+ .*(\n|$))+/,'').trim().replace(/(^|\s)\*\*(\S(?:.*?\S)?)\*\*(?=[\s.,:;!?)]|$)/g,'$1$2');

// The segmenter also stops after a list number, after "Dr." and inside brackets.
const unfinished = /^\S+\.$|\s(?:dr|mrs?|ms|vs|fig|i\.e|e\.g)\.$|\([^)]*$/i;
// Text in backticks or double quotes. A mark without its pair, or with a pair far away, encloses nothing.
// Chinese and similar text has no space before a mark. In Hebrew, a quote mark is also a part of some words.
const enclosed = /(?<![\p{LC}\p{N}\p{Script=Hebrew}])([`"])(?=\S)(?:(?!\1).){0,200}(?<=\S)\1|“[^”]{0,200}”/gu;

/** Where each sentence of a line ends. */
function* sentenceEnds(line) {
  let start = 0;
  const pairs = [...line.matchAll(enclosed)].map(({0:text, index}) => [index, index+text.length]);
  for (const {segment, index} of new Intl.Segmenter('en',{granularity:'sentence'}).segment(line)) {
    const end = index+segment.trimEnd().length;
    const before = line.slice(Math.max(start,end-200),end), after = line.slice(end);
    if (after && (unfinished.test(before) || /^\s+[^\p{L}\p{N}\s]*\p{Ll}/u.test(after) || /[.!?]["'”’)\]]*$/.test(before) && /^\S/.test(after) ||
      pairs.some(([open, close]) => open < end && end < close))) continue;
    yield end;
    start = index+segment.length;
  }
}

/** At most limit characters, cut at the end of a sentence if possible and else at a word. */
export function shorten(text, limit) {
  const line = oneLine(plain(text)), letters = [...line];
  if (letters.length <= limit) return line;
  let end = 0;
  for (const next of sentenceEnds(line)) {
    if ([...line.slice(0,next)].length > limit) break;
    end = next;
  }
  if (end) return line.slice(0,end);
  const cut = letters.slice(0,limit-3).join('');
  return cut.replace(/\s+\S*$/,'')+'...';
}

/** The first sentence, without a list mark. */
export function firstSentence(text) {
  const [paragraph] = plain(text).split(/\n\s*(?:\n|(?=(?:[-*#>]|\d+[.)]) ))/);
  const line = oneLine(paragraph).replace(/^(?:(?:[-*#>]+|\d+[.)])(?: |$))+/,'');
  const [end = 0] = sentenceEnds(line);
  return line.slice(0,end);
}
