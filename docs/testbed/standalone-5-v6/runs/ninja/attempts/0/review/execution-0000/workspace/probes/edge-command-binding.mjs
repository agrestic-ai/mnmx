import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const target = resolve(process.argv[2], 'index.mjs');
const cwd = mkdtempSync(join(tmpdir(), 'ninja-review-'));
const write = (file, content) => writeFileSync(join(cwd, file), content);
const read = file => {
  try { return readFileSync(join(cwd, file), 'utf8'); }
  catch (error) { if (error.code === 'ENOENT') return null; throw error; }
};
function run() {
  const result = spawnSync(process.execPath, [target], { cwd, encoding: 'utf8', timeout: 5000 });
  if (result.error) throw result.error;
  return result.status;
}
let result;
try {
  write('build.ninja', 'rule write\n  command = echo rule > $out\n' +
    'build control: write\nbuild overridden: write\n  command = echo edge > overridden\n' +
    'default control overridden\n');
  const exit = run();
  const control = read('control')?.trim();
  const overridden = read('overridden')?.trim();
  const pass = exit === 0 && control === 'rule' && overridden === 'edge';
  result = { status: pass ? 'pass' : 'fail', detail: JSON.stringify({ exit, control, overridden }) };
} catch (error) {
  result = { status: 'infrastructure', detail: String(error) };
} finally {
  rmSync(cwd, { recursive: true, force: true });
}
console.log(JSON.stringify(result));
