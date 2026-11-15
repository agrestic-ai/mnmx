import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

const target = resolve(process.argv[2], 'index.mjs');
const cwd = mkdtempSync(join(tmpdir(), 'ninja-edge-command-'));
const run = name => spawnSync(process.execPath, [target, name], { cwd, encoding: 'utf8', timeout: 5000 });
function check() {
  writeFileSync(join(cwd, 'build.ninja'), 'command = true\nrule make\n  command = touch $out\nbuild control: make\nbuild overridden: make\n  command = false\n');
  const control = run('control');
  const changed = run('overridden');
  const outputExists = existsSync(join(cwd, 'overridden'));
  const diagnostic = [changed.stdout, changed.stderr].join('').trim();
  return {
    status: !control.error && control.status === 0 && !changed.error && changed.status > 0 && diagnostic && !outputExists ? 'pass' : 'fail',
    detail: JSON.stringify({ controlExit: control.status, overriddenExit: changed.status, outputExists, diagnostic }),
  };
}
try {
  console.log(JSON.stringify(check()));
} catch (error) {
  console.log(JSON.stringify({ status: 'infrastructure', detail: String(error) }));
} finally {
  rmSync(cwd, { recursive: true, force: true });
}
