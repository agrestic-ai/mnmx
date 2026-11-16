import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync, unlinkSync, utimesSync } from 'node:fs';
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
  write('build.ninja', 'rule copy\n  command = cp $in $out && test -f guard\nbuild result: copy input\n');
  write('input', 'first');
  write('guard', '');
  const initial = run();
  const first = read('result');
  unlinkSync(join(cwd, 'guard'));
  await new Promise(resolve => setTimeout(resolve, 1100));
  write('input', 'second');
  utimesSync(join(cwd, 'result'), 1, 1);
  const failed = run();
  const partial = read('result');
  const retry = run();
  write('guard', '');
  const recovered = run();
  const recovery = read('result');
  const pass = initial === 0 && first === 'first' && failed > 0 &&
    partial === 'second' && retry > 0 && recovered === 0 && recovery === 'second';
  result = { status: pass ? 'pass' : 'fail', detail: JSON.stringify({
    initial, first, failed, partial, retry, recovered, recovery
  }) };
} catch (error) {
  result = { status: 'infrastructure', detail: String(error) };
} finally {
  rmSync(cwd, { recursive: true, force: true });
}
console.log(JSON.stringify(result));
