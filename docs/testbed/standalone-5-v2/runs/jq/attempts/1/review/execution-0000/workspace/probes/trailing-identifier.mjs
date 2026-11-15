import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const entry = resolve(process.argv[2], 'index.mjs');
const cwd = mkdtempSync(join(tmpdir(), 'jq-review-'));
let result;
try {
  const run = (filter) => {
    const child = spawnSync(process.execPath, [entry, '-c', filter], {
      cwd, input: '{"a":{"b":3}}', encoding: 'utf8', timeout: 3000
    });
    if (child.error) throw child.error;
    return { filter, exit: child.status, signal: child.signal,
      stdout: child.stdout, stderr: child.stderr };
  };
  const isThree = (r) => {
    if (r.exit !== 0) return false;
    try { return JSON.parse(r.stdout) === 3; }
    catch (error) { if (error instanceof SyntaxError) return false; throw error; }
  };
  const control = run('.a.b');
  const tested = run('.a.b EOF');
  const rejected = Number.isInteger(tested.exit) && tested.exit !== 0 && tested.stderr.trim().length > 0;
  result = { status: isThree(control) && rejected ? 'pass' : 'fail',
    detail: JSON.stringify({ control, tested, expected: 'nonzero exit and diagnostic' }) };
} catch (error) {
  result = { status: 'infrastructure', detail: String(error) };
} finally {
  rmSync(cwd, { recursive: true, force: true });
}
console.log(JSON.stringify(result));
