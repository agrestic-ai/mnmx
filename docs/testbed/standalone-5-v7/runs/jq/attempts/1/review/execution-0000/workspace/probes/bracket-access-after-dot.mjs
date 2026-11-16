import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const target = resolve(process.argv[2]);
const cwd = mkdtempSync(join(tmpdir(), 'jq-access-'));
const input = '{"a":{"b":[2,3]}}';
const cases = [
  ['.a["b"][-1]', 3],
  ['.a.["b"]', [2,3]],
  ['.a.b.[-1]', 3]
];
let result;
try {
  const observations = [];
  let status = 'pass';
  for (const [filter, expected] of cases) {
    const run = spawnSync(process.execPath, [join(target, 'index.mjs'), '-c', filter],
      { cwd, input, encoding: 'utf8', timeout: 4000 });
    const { status: exit, signal, stdout, stderr, error } = run;
    observations.push({ filter, expected, exit, signal, stdout, stderr, error: error?.code });
    if (error && error.code !== 'ETIMEDOUT') {
      status = 'infrastructure';
      break;
    }
    let matches = false;
    if (exit === 0) {
      try {
        matches = JSON.stringify(JSON.parse(stdout)) === JSON.stringify(expected);
      } catch (err) {
        if (!(err instanceof SyntaxError)) throw err;
      }
    }
    if (!matches) status = 'fail';
  }
  result = { status, detail: JSON.stringify({ input, observations }) };
} finally {
  rmSync(cwd, { recursive: true, force: true });
}
console.log(JSON.stringify(result));
