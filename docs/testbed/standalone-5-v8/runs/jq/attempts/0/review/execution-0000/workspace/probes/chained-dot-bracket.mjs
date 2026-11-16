import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const target = resolve(process.argv[2]);
const cwd = mkdtempSync(join(tmpdir(), 'jq-bracket-review-'));
const input = '{"outer key":{"inner key":42}}';
let result;
try {
  const observations = [
    '.["outer key"]["inner key"]',
    '.["outer key"].["inner key"]',
  ].map(filter => {
    const { status, signal, stdout, stderr, error } = spawnSync(
      process.execPath, [join(target, 'index.mjs'), '-c', filter],
      { cwd, input, encoding: 'utf8', timeout: 5000 },
    );
    let value;
    try { value = JSON.parse(stdout); } catch (e) {
      if (!(e instanceof SyntaxError)) throw e;
    }
    return { filter, status, signal, stdout, stderr, error: error?.code, value };
  });
  result = {
    status: observations.some(o => o.error) ? 'infrastructure'
      : observations.every(o => o.status === 0 && o.value === 42) ? 'pass' : 'fail',
    detail: JSON.stringify({ input, observations }),
  };
} finally {
  rmSync(cwd, { recursive: true, force: true });
}
console.log(JSON.stringify(result));
