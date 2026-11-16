import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

function probe() {
  const entry = join(resolve(process.argv[2]), 'index.mjs');
  if (!existsSync(entry)) return { status: 'fail', detail: 'Missing public index.mjs entrypoint' };
  const cwd = mkdtempSync(join(tmpdir(), 'jq-access-review-'));
  try {
    const cases = [
      { filter: '.items[-1]["score"]', expected: [12] },
      { filter: '.items.[-1].["score"]', expected: [12] },
      { filter: '.items . [ -1 ] . [ "score" ]', expected: [12] }
    ];
    const input = '{"items":[{"score":7},{"score":12}]}';
    const observations = [];
    let passed = true;
    for (const { filter, expected } of cases) {
      const result = spawnSync(process.execPath, [entry, '-c', filter], {
        cwd, input, encoding: 'utf8', timeout: 5000
      });
      if (result.error && result.error.code !== 'ETIMEDOUT') throw result.error;
      let values;
      try {
        values = result.stdout.trim().split('\n').filter(Boolean).map(line => JSON.parse(line));
      } catch (error) {
        if (!(error instanceof SyntaxError)) throw error;
      }
      passed &&= result.status === 0 && JSON.stringify(values) === JSON.stringify(expected);
      observations.push({ filter, expected, exit: result.status, signal: result.signal, stdout: result.stdout, stderr: result.stderr });
    }
    return { status: passed ? 'pass' : 'fail', detail: JSON.stringify({ input, observations }) };
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
}
let outcome;
try {
  outcome = probe();
} catch (error) {
  outcome = { status: 'infrastructure', detail: String(error) };
}
console.log(JSON.stringify(outcome));
