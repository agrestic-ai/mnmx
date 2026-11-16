import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

function review(cwd) {
  const entry = resolve(process.argv[2], 'index.mjs');
  if (!existsSync(entry)) return { status: 'fail', detail: 'Missing index.mjs' };
  for (const [stage, filter, expected] of [
    ['control: index a nonempty constructor', '[7][0]', 7],
    ['control: index an empty array through a pipe', '[] | .[0]', null],
    ['directly index an empty constructor', '[][0]', null],
  ]) {
    const child = spawnSync(process.execPath, [entry, '-c', filter], {
      cwd, input: 'null\n', encoding: 'utf8', timeout: 5000,
    });
    const detail = JSON.stringify({ stage, filter, input: null, expected,
      exit: child.status, signal: child.signal, stdout: child.stdout,
      stderr: child.stderr, error: child.error?.message });
    if (child.error || child.signal) return { status: 'infrastructure', detail };
    let value;
    try { value = JSON.parse(child.stdout); }
    catch (error) { if (!(error instanceof SyntaxError)) throw error; }
    if (child.status !== 0 || value !== expected) return { status: 'fail', detail };
    if (filter === '[][0]') return { status: 'pass', detail };
  }
}

let cwd;
let result;
try {
  cwd = mkdtempSync(join(tmpdir(), 'jq-empty-array-index-'));
  result = review(cwd);
} catch (error) {
  result = { status: 'infrastructure', detail: String(error) };
} finally {
  try { if (cwd) rmSync(cwd, { recursive: true, force: true }); }
  catch (error) { result = { status: 'infrastructure', detail: String(error) }; }
}
console.log(JSON.stringify(result));
