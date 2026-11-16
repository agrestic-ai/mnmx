import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { isDeepStrictEqual } from 'node:util';

function probe() {
  if (!process.argv[2]) {
    return { status: 'infrastructure', detail: 'Missing target directory argument' };
  }
  const entry = join(resolve(process.argv[2]), 'index.mjs');
  if (!existsSync(entry)) {
    return { status: 'fail', detail: 'Missing target index.mjs' };
  }
  const cwd = mkdtempSync(join(tmpdir(), 'jq-key-probe-'));
  try {
    const filter = '{string: 11, number: 10}';
    const expected = { string: 11, number: 10 };
    const run = spawnSync(process.execPath, [entry, '-n', '-c', filter], {
      cwd,
      input: '',
      encoding: 'utf8',
      timeout: 5000
    });
    if (run.error) {
      return { status: run.error.code === 'ETIMEDOUT' ? 'fail' : 'infrastructure',
        detail: `Invocation failed for ${filter}: ${run.error.message}` };
    }
    let value;
    try {
      value = JSON.parse(run.stdout);
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error;
    }
    return {
      status: run.status === 0 && isDeepStrictEqual(value, expected) ? 'pass' : 'fail',
      detail: JSON.stringify({ filter, expected, exit: run.status, signal: run.signal,
        stdout: run.stdout, stderr: run.stderr })
    };
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
}

console.log(JSON.stringify(probe()));
