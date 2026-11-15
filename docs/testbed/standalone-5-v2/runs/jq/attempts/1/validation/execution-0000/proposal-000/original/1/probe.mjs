import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

function verify(cwd, target) {
  const input = '{"EOF":17}';
  const cases = ['.EOF', '. EOF'];
  const observations = cases.map(filter => {
    const { status, stdout, stderr, signal, error } = spawnSync(
      process.execPath,
      [join(target, 'index.mjs'), '-c', filter],
      { cwd, input, encoding: 'utf8', timeout: 4000 }
    );
    return { filter, status, stdout, stderr, signal, error };
  });
  const detail = JSON.stringify({ input, observations });
  if (observations.some(({ error }) => error && error.code !== 'ETIMEDOUT')) {
    return { status: 'infrastructure', detail };
  }
  const [control, invalid] = observations;
  let controlValue;
  try {
    controlValue = JSON.parse(control.stdout);
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
  }
  const pass = control.status === 0 && controlValue === 17 &&
    Number.isInteger(invalid.status) && invalid.status !== 0 &&
    invalid.stderr.trim().length > 0;
  return { status: pass ? 'pass' : 'fail', detail };
}

const target = resolve(process.argv[2]);
const cwd = mkdtempSync(join(tmpdir(), 'jq-dot-adjacency-'));
let result;
try {
  result = verify(cwd, target);
} finally {
  rmSync(cwd, { recursive: true, force: true });
}
console.log(JSON.stringify(result));
