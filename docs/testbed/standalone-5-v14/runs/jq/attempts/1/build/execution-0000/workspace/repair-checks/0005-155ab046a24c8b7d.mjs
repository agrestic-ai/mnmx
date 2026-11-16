import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { isDeepStrictEqual } from 'node:util';

function check() {
  if (!process.argv[2]) return { status: 'infrastructure', detail: 'Missing target argument' };
  const script = join(resolve(process.argv[2]), 'index.mjs');
  if (!existsSync(script)) return { status: 'fail', detail: 'Missing index.mjs' };
  const cwd = mkdtempSync(join(tmpdir(), 'jq-review-'));
  try {
    const cases = [{"filter": ".[\"label\"]", "input": "{\"label\":7,\"-\":8,\"]\":9}", "expected": [7]}, {"filter": ".[\"-\"]", "input": "{\"label\":7,\"-\":8,\"]\":9}", "expected": [8]}, {"filter": ".[\"]\"]", "input": "{\"label\":7,\"-\":8,\"]\":9}", "expected": [9]}];
    const observations = [];
    let passed = true;
    for (const { filter, input, expected } of cases) {
      const result = spawnSync(process.execPath, [script, '-c', filter], {
        cwd, input, encoding: 'utf8', timeout: 5000
      });
      if (result.error) {
        return {
          status: result.error.code === 'ETIMEDOUT' ? 'fail' : 'infrastructure',
          detail: JSON.stringify({ filter, input, error: result.error.message })
        };
      }
      let values;
      try {
        values = result.stdout.trim() ? result.stdout.trim().split('\n').map(line => JSON.parse(line)) : [];
      } catch (error) {
        if (!(error instanceof SyntaxError)) throw error;
      }
      passed = passed && result.status === 0 && isDeepStrictEqual(values, expected);
      observations.push({ filter, input, expected, exit: result.status,
        signal: result.signal, stdout: result.stdout, stderr: result.stderr });
    }
    return { status: passed ? 'pass' : 'fail', detail: JSON.stringify(observations) };
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
}

try {
  console.log(JSON.stringify(check()));
} catch (error) {
  console.log(JSON.stringify({ status: 'infrastructure', detail: String(error) }));
}
