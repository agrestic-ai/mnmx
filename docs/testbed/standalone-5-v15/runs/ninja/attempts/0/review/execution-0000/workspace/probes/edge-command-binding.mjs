import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

let cwd;
let result;
try {
  const entry = join(resolve(process.argv[2]), 'index.mjs');
  cwd = mkdtempSync(join(tmpdir(), 'ninja-edge-command-'));
  writeFileSync(join(cwd, 'build.ninja'), [
    'rule emit',
    '  command = printf rule > $out',
    'build control: emit',
    'build overridden: emit',
    '  command = printf edge > overridden',
    'default control overridden',
    '',
  ].join('\n'));
  const run = spawnSync(process.execPath, [entry], { cwd, encoding: 'utf8', timeout: 5000 });
  const content = name => existsSync(join(cwd, name)) ? readFileSync(join(cwd, name), 'utf8') : null;
  const control = content('control');
  const overridden = content('overridden');
  const detail = JSON.stringify({ exit: run.status, signal: run.signal, stderr: run.stderr, error: run.error?.message, control, overridden });
  result = { status: run.error || run.signal ? 'infrastructure' : run.status === 0 && control === 'rule' && overridden === 'edge' ? 'pass' : 'fail', detail };
} catch (error) {
  result = { status: 'infrastructure', detail: String(error) };
} finally {
  if (cwd) rmSync(cwd, { recursive: true, force: true });
}
console.log(JSON.stringify(result));
