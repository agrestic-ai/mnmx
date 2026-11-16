import { existsSync, mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

const target = resolve(process.argv[2], 'index.mjs');
const cwd = mkdtempSync(join(tmpdir(), 'ninja-phony-mtime-'));
const out = join(cwd, 'out');
const stamp = join(cwd, 'stamp');
const run = () => spawnSync(process.execPath, [target], { cwd, encoding: 'utf8', timeout: 5000 });
const contents = () => existsSync(out) ? readFileSync(out, 'utf8') : null;
function check() {
  writeFileSync(join(cwd, 'build.ninja'), 'rule append\n  command = echo ran >> $out\nbuild stamp: phony\nbuild out: append stamp\n');
  writeFileSync(stamp, '');
  const initial = run();
  const before = contents();
  if (initial.error || initial.status !== 0 || before !== 'ran\n') {
    return { status: 'fail', detail: JSON.stringify({ stage: 'initial build', exit: initial.status, before, stderr: initial.stderr }) };
  }
  const unchanged = run();
  const unchangedContents = contents();
  if (unchanged.error || unchanged.status !== 0 || unchangedContents !== before) {
    return { status: 'fail', detail: JSON.stringify({ stage: 'unchanged control', exit: unchanged.status, unchangedContents, stderr: unchanged.stderr }) };
  }
  const newer = Math.floor(Date.now() / 1000) - 60;
  utimesSync(out, newer - 20, newer - 20);
  utimesSync(stamp, newer, newer);
  const updated = run();
  const after = contents();
  return {
    status: !updated.error && updated.status === 0 && after === 'ran\nran\n' ? 'pass' : 'fail',
    detail: JSON.stringify({ unchangedContents, inputNewerBySeconds: 20, exit: updated.status, after, stderr: updated.stderr }),
  };
}
try {
  console.log(JSON.stringify(check()));
} catch (error) {
  console.log(JSON.stringify({ status: 'infrastructure', detail: String(error) }));
} finally {
  rmSync(cwd, { recursive: true, force: true });
}
