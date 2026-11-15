import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { isDeepStrictEqual } from 'node:util';

const input = '{"a":{"x":1,"y":2},"b":{"x":3},"y":4}';
const cases = [
  ['(.a, .b) | .x', [1, 3]],
  ['.a, .b | .x', [1, 3]],
  ['.a | (.x, .y)', [1, 2]],
  ['.a | .x, .y', [1, 2]],
];
function run() {
  if (!process.argv[2]) throw new Error('Target directory argument is required');
  const target = resolve(process.argv[2], 'index.mjs');
  const cwd = mkdtempSync(join(tmpdir(), 'jq-precedence-'));
  try {
    const observations = cases.map(([filter, expected]) => {
      const result = spawnSync(process.execPath, [target, '-c', filter], {
        cwd, input, encoding: 'utf8', timeout: 4000,
      });
      if (result.error && result.error.code !== 'ETIMEDOUT') throw result.error;
      let actual = null;
      if (result.status === 0) {
        try {
          const output = result.stdout.trim();
          actual = output ? output.split('\n').map(line => JSON.parse(line)) : [];
        } catch (error) {
          if (!(error instanceof SyntaxError)) throw error;
        }
      }
      return {
        filter, expected, actual, exit: result.status, signal: result.signal,
        timedOut: result.error?.code === 'ETIMEDOUT',
        stdout: result.stdout, stderr: result.stderr,
      };
    });
    const pass = observations.every(o => o.exit === 0 && isDeepStrictEqual(o.actual, o.expected));
    return { status: pass ? 'pass' : 'fail', detail: JSON.stringify({ input, observations }) };
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
}
let report;
try {
  report = run();
} catch (error) {
  report = { status: 'infrastructure', detail: String(error) };
}
console.log(JSON.stringify(report));
