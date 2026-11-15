import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

function run(target, cwd, filter) {
  const result = spawnSync(process.execPath, [target, '-c', filter], {
    cwd, input: 'null\n', encoding: 'utf8', timeout: 5000,
  });
  const { status, signal, stdout, stderr, error } = result;
  return { filter, status, signal, stdout, stderr, error: error?.code };
}

function check(target, cwd) {
  if (!existsSync(target)) return { status: 'fail', detail: 'Missing index.mjs' };
  const control = run(target, cwd, '1 + 2');
  const invalid = run(target, cwd, '1 constructor 2');
  const detail = JSON.stringify({ control, invalid });
  const runnerError = [control, invalid].some(result => result.error && result.error !== 'ETIMEDOUT');
  if (runnerError) return { status: 'infrastructure', detail };
  const passed = control.status === 0 && Number(control.stdout.trim()) === 3
    && invalid.status !== null && invalid.status !== 0 && invalid.stderr.trim().length > 0;
  return { status: passed ? 'pass' : 'fail', detail };
}

if (!process.argv[2]) {
  console.log(JSON.stringify({ status: 'infrastructure', detail: 'Missing target directory argument' }));
} else {
  const cwd = mkdtempSync(join(tmpdir(), 'jq-infix-'));
  let result;
  try {
    result = check(join(resolve(process.argv[2]), 'index.mjs'), cwd);
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
  console.log(JSON.stringify(result));
}
