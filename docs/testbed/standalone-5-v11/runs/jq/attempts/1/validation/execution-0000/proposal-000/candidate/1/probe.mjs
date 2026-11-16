import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const entry = resolve(process.argv[2], 'index.mjs');
const cwd = mkdtempSync(join(tmpdir(), 'jq-index-review-'));
const input = '[{"score":7},{"score":12}]';
let report;
try {
  const observations = ['.[-1].score', '.[((-1))].score', '.[-(1)].score'].map(filter => {
    const run = spawnSync(process.execPath, [entry, '-c', filter], {
      input, encoding: 'utf8', cwd, timeout: 5000
    });
    return { filter, exit: run.status, signal: run.signal, stdout: run.stdout,
      stderr: run.stderr, error: run.error?.message };
  });
  const passes = observations.every(({ exit, stdout }) => {
    if (exit !== 0) return false;
    try { return JSON.parse(stdout) === 12; }
    catch (error) { if (error instanceof SyntaxError) return false; throw error; }
  });
  report = {
    status: observations.some(run => run.error) ? 'infrastructure' : passes ? 'pass' : 'fail',
    detail: JSON.stringify({ input, expected: 12, observations })
  };
} finally {
  rmSync(cwd, { recursive: true, force: true });
}
console.log(JSON.stringify(report));
