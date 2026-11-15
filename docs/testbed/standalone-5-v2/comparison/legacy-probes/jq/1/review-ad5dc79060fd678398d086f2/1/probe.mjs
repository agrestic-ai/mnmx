import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { isDeepStrictEqual } from 'node:util';

function review(cwd) {
  if (!process.argv[2]) return { status: 'infrastructure', detail: 'Missing target directory argument' };
  const entry = resolve(process.argv[2], 'index.mjs');
  if (!existsSync(entry)) return { status: 'fail', detail: 'Missing target index.mjs' };
  const filter = '{x: .a | .b, y: .c}';
  const input = '{"a":{"b":1},"c":2}';
  const result = spawnSync(process.execPath, [entry, '-c', filter], {
    cwd, input, encoding: 'utf8', timeout: 5000, maxBuffer: 65536
  });
  if (result.error) return { status: 'infrastructure', detail: result.error.message };
  const expected = { x: 1, y: 2 };
  let actual;
  try {
    actual = JSON.parse(result.stdout);
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
  }
  const pass = result.status === 0 && isDeepStrictEqual(actual, expected);
  return {
    status: pass ? 'pass' : 'fail',
    detail: `Filter ${filter} on ${input} expected ${JSON.stringify(expected)} and exit 0. Observed exit ${result.status}, signal ${result.signal}, stdout ${JSON.stringify(result.stdout)}, stderr ${JSON.stringify(result.stderr)}`
  };
}

let cwd;
let outcome;
try {
  cwd = mkdtempSync(join(tmpdir(), 'jq-object-field-pipe-'));
  outcome = review(cwd);
} catch (error) {
  outcome = { status: 'infrastructure', detail: error.message };
} finally {
  if (cwd) {
    try {
      rmSync(cwd, { recursive: true, force: true });
    } catch (error) {
      outcome = { status: 'infrastructure', detail: error.message };
    }
  }
}
console.log(JSON.stringify(outcome));
