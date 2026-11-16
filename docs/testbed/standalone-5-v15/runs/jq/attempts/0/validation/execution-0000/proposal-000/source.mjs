import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { isDeepStrictEqual } from 'node:util';

function review() {
  const target = process.argv[2];
  if (!target) return {status:'infrastructure', detail:'Missing target directory argument'};
  const entry = resolve(target, 'index.mjs');
  const cwd = mkdtempSync(join(tmpdir(), 'jq-string-literals-'));
  const input = '["a","b"]';
  const observations = [];
  try {
    for (const [stage, filter, expected] of [
      ['plain-string control', 'map("L" + . + "R")', [['LaR','LbR']]],
      ['punctuation string literals', 'map("[" + . + "]")', [['[a]','[b]']]],
    ]) {
      const child = spawnSync(process.execPath, [entry, '-c', filter], {
        cwd, input, encoding:'utf8', timeout:5000,
      });
      const {status:exit, signal, stdout, stderr, error} = child;
      observations.push({stage, filter, input, expected, exit, signal, stdout, stderr, runnerError:error?.message});
      if (error || signal || exit === null)
        return {status:'infrastructure', detail:JSON.stringify(observations)};
      let actual;
      try {
        const trimmed = stdout.trim();
        actual = trimmed ? trimmed.split('\n').map(line => JSON.parse(line)) : [];
      } catch (e) {
        if (!(e instanceof SyntaxError)) throw e;
      }
      if (exit !== 0 || !isDeepStrictEqual(actual, expected))
        return {status:'fail', detail:JSON.stringify(observations)};
    }
    return {status:'pass', detail:JSON.stringify(observations)};
  } finally {
    rmSync(cwd, {recursive:true, force:true});
  }
}

let result;
try {
  result = review();
} catch (e) {
  result = {status:'infrastructure', detail:String(e.stack || e)};
}
console.log(JSON.stringify(result));
