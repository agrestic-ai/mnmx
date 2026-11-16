import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const entry = resolve(process.argv[2], 'index.mjs');
let scratch;
const evidence = [];
let status = 'infrastructure';
let reason = '';
try {
  if (!existsSync(entry)) {
    status = 'fail';
    reason = 'Missing public index.mjs';
  } else {
    scratch = mkdtempSync(join(tmpdir(), 'ninja-braced-'));
    function build(stage, variable, out) {
      writeFileSync(join(scratch, 'build.ninja'),
        variable + ' = apple\nrule make\n  command = printf %s ${' + variable + '} > $out\nbuild ' + out + ': make\n');
      const child = spawnSync(process.execPath, [entry, out], {
        cwd: scratch, encoding: 'utf8', timeout: 5000, killSignal: 'SIGKILL'
      });
      const result = {
        stage, exit: child.status, signal: child.signal,
        stderr: child.stderr?.trim().slice(0, 1200),
        content: existsSync(join(scratch, out)) ? readFileSync(join(scratch, out), 'utf8') : null
      };
      evidence.push(result);
      if (child.error || child.signal) throw new Error(child.error?.message ?? 'Child signaled');
      return result.exit === 0 && result.content === 'apple';
    }
    if (!build('braced simple name control', 'stem', 'control')) {
      status = 'fail';
      reason = 'Simple braced variable expansion failed';
    } else {
      status = build('braced dotted name', 'file.stem', 'out') ? 'pass' : 'fail';
      reason = 'Expanded the explicitly delimited variable file.stem';
    }
  }
} catch (error) {
  status = 'infrastructure';
  reason = error.message;
} finally {
  if (scratch) rmSync(scratch, { recursive: true, force: true });
}
console.log(JSON.stringify({ status, detail: JSON.stringify({ reason, evidence }) }));
