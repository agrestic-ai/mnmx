/** Compare the install links in public text with the versions in the package files. */

/** True when a caret range of the form ^X.Y.Z accepts the version. Written by hand: no dependency. */
export function caretAccepts(range, version) {
  const wanted = /^\^(\d+)\.(\d+)\.(\d+)$/.exec(range);
  const actual = /^(\d+)\.(\d+)\.(\d+)$/.exec(version);
  if (!wanted || !actual) return false;
  const [lo, cur] = [wanted.slice(1).map(Number), actual.slice(1).map(Number)];
  // ^0.Y.Z accepts only 0.Y.W with W >= Z; ^X.Y.Z (X > 0) accepts X.B.C at or above X.Y.Z.
  if (lo[0] !== cur[0]) return false;
  if (lo[0] === 0 && lo[1] !== cur[1]) return false;
  for (let i = 1; i < 3; i++) {
    if (cur[i] > lo[i]) return true;
    if (cur[i] < lo[i]) return false;
  }
  return true;
}

/** Returns a list of error messages; an empty list means every link matches. */
export function releaseVersionErrors({engine, harness, harnessEngineRange, texts}) {
  const errors = [];
  if (!caretAccepts(harnessEngineRange, engine)) {
    errors.push(`The harness asks for @mnmx/engine ${harnessEngineRange}, which does not accept engine ${engine}`);
  }
  const rules = [
    [/releases\/(?:download|tag)\/v(\d[0-9A-Za-z.+-]*)/g, `v${engine}`, 1, 'release link'],
    [/mnmx-engine-(\d[0-9A-Za-z.+-]*?)\.tgz/g, engine, 1, 'engine file'],
    [/mnmx-harness-(\d[0-9A-Za-z.+-]*?)\.tgz/g, harness, 1, 'harness file'],
  ];
  for (const [name, text] of Object.entries(texts)) {
    for (const [pattern, expected, group, label] of rules) {
      for (const match of text.matchAll(pattern)) {
        const found = label === 'release link' ? `v${match[group]}` : match[group];
        if (found !== expected) errors.push(`${name}: ${label} names ${found}, expected ${expected}`);
      }
    }
  }
  return errors;
}

/** The newest section of a changelog: from the first "## " heading to the next one. Older sections name older files. */
export function newestSection(changelog) {
  const headings = [...changelog.matchAll(/^## .*$/gm)];
  if (!headings.length) return '';
  return changelog.slice(headings[0].index, headings[1]?.index ?? changelog.length);
}
