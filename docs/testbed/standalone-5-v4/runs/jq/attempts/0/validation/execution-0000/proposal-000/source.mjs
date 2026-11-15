import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const fixture = '{"value":17}';
function review() {
  if (!process.argv[2]) return { status: 'infrastructure', detail: 'Expected a target directory argument' };
  const entry = join(resolve(process.argv[2]), 'index.mjs');
  try {
    if (!statSync(entry).isFile()) return { status: 'fail', detail: 'index.mjs is not a file' };
  } catch (error) {
    return {
      status: error.code === 'ENOENT' || error.code === 'ENOTDIR' ? 'fail' : 'infrastructure',
      detail: error.message
    };
  }
  const cwd = mkdtempSync(join(tmpdir(), 'jq-json-whitespace-'));
  try {
    const run = input => spawnSync(process.execPath, [entry, '-c', '.'], {
      cwd, input, encoding: 'utf8', timeout: 5000
    });
    const control = run('\t' + fixture);
    const malformed = run('\f' + fixture);
    for (const result of [control, malformed]) {
      if (result.error && result.error.code !== 'ETIMEDOUT') {
        return { status: 'infrastructure', detail: result.error.message };
      }
    }
    const describe = ({ status, signal, stdout, stderr }) => ({ status, signal, stdout, stderr });
    const detail = JSON.stringify({
      filter: '.', controlInput: '\t' + fixture, control: describe(control),
      malformedInput: '\f' + fixture, malformed: describe(malformed)
    });
    let value;
    try { value = JSON.parse(control.stdout); } catch (error) {
      if (!(error instanceof SyntaxError)) throw error;
    }
    const controlPassed = control.status === 0 && value?.value === 17 &&
      Object.keys(value).length === 1;
    const rejected = Number.isInteger(malformed.status) && malformed.status !== 0 &&
      Boolean(malformed.stderr.trim());
    return { status: controlPassed && rejected ? 'pass' : 'fail', detail };
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
}

let outcome;
try { outcome = review(); } catch (error) {
  outcome = { status: 'infrastructure', detail: error.message };
}
console.log(JSON.stringify(outcome));
