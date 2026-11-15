import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { isDeepStrictEqual } from 'node:util';

const entry = join(resolve(process.argv[2]), 'index.mjs');
const filter = '.[] | .a, .b + 10';
const input = '[{"a":1,"b":2},{"a":3,"b":4}]';
const expected = [1, 12, 3, 14];
const cwd = mkdtempSync(join(tmpdir(), 'jq-review-'));
let result;
try {
  if (!existsSync(entry)) {
    result = { status: 'fail', detail: 'Missing public index.mjs entrypoint' };
  } else {
    const run = spawnSync(process.execPath, [entry, '-c', filter], {
      cwd, input, encoding: 'utf8', timeout: 5000, killSignal: 'SIGKILL'
    });
    let actual;
    try {
      if (typeof run.stdout === 'string') {
        actual = run.stdout.trim().split('\n').filter(Boolean).map(line => JSON.parse(line));
      }
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error;
    }
    const status = run.error && run.error.code !== 'ETIMEDOUT'
      ? 'infrastructure'
      : run.status === 0 && isDeepStrictEqual(actual, expected) ? 'pass' : 'fail';
    result = {
      status,
      detail: JSON.stringify({
        filter, input, expected, actual, exit: run.status, signal: run.signal,
        stdout: run.stdout, stderr: run.stderr, error: run.error?.message
      })
    };
  }
} finally {
  rmSync(cwd, { force: true, recursive: true });
}
console.log(JSON.stringify(result));
