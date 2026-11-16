import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

function review() {
  if (!process.argv[2]) return { status: 'infrastructure', detail: 'Missing target directory argument' };
  const entry = resolve(process.argv[2], 'index.mjs');
  if (!existsSync(entry)) return { status: 'fail', detail: 'Missing public CLI entry point index.mjs' };
  const cwd = mkdtempSync(join(tmpdir(), 'jq-bracket-review-'));
  const input = JSON.stringify({ outer: [{ name: 'first' }, { name: 'last' }] });
  const expected = 'last';
  const observations = [];
  try {
    for (const [stage, filter] of [
      ['control', '.outer[-1]["name"]'],
      ['dot-bracket suffixes', '.outer.[-1].["name"]'],
    ]) {
      const run = spawnSync(process.execPath, [entry, '-c', filter], {
        cwd, input, encoding: 'utf8', timeout: 5000,
      });
      observations.push({
        stage, filter, exit: run.status, signal: run.signal,
        stdout: run.stdout, stderr: run.stderr, error: run.error?.message,
      });
      const detail = JSON.stringify({ input, expected, observations });
      if (run.error || run.signal) return { status: 'infrastructure', detail };
      let value;
      try {
        value = JSON.parse(run.stdout);
      } catch (error) {
        if (!(error instanceof SyntaxError)) throw error;
      }
      if (run.status !== 0 || value !== expected) return { status: 'fail', detail };
    }
    return { status: 'pass', detail: JSON.stringify({ input, expected, observations }) };
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
}

let result;
try {
  result = review();
} catch (error) {
  result = { status: 'infrastructure', detail: String(error) };
}
console.log(JSON.stringify(result));
