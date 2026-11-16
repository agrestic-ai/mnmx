import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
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
    scratch = mkdtempSync(join(tmpdir(), 'ninja-separators-'));
    function runCase(label, dependencies) {
      const cwd = join(scratch, label);
      mkdirSync(cwd);
      writeFileSync(join(cwd, 'build.ninja'),
        'rule make\n  command = cat $in >> $out\nbuild out: make ' + dependencies + '\n');
      for (const [file, data] of [['src', 'src\n'], ['header', 'header\n'], ['stamp', 'stamp\n']]) {
        writeFileSync(join(cwd, file), data);
        utimesSync(join(cwd, file), 100, 100);
      }
      function run(stage) {
        const child = spawnSync(process.execPath, [entry, 'out'], {
          cwd, encoding: 'utf8', timeout: 5000, killSignal: 'SIGKILL'
        });
        const result = {
          stage: label + '/' + stage, exit: child.status, signal: child.signal,
          stderr: child.stderr?.trim().slice(0, 1200), output: existsSync(join(cwd, 'out'))
            ? readFileSync(join(cwd, 'out'), 'utf8') : null
        };
        evidence.push(result);
        if (child.error || child.signal) throw new Error(child.error?.message ?? 'Child signaled');
        return result;
      }
      const first = run('first build');
      if (first.exit !== 0 || first.output !== 'src\n') return false;
      const steady = run('unchanged');
      if (steady.exit !== 0 || steady.output !== 'src\n') return false;
      utimesSync(join(cwd, 'out'), 200, 200);
      utimesSync(join(cwd, 'stamp'), 300, 300);
      const order = run('order-only input newer');
      if (order.exit !== 0 || order.output !== 'src\n') return false;
      utimesSync(join(cwd, 'header'), 300, 300);
      const implicit = run('implicit input newer');
      return implicit.exit === 0 && implicit.output === 'src\nsrc\n';
    }
    if (!runCase('spaced', 'src | header || stamp')) {
      status = 'fail';
      reason = 'Spaced positive control failed';
    } else {
      status = runCase('adjacent', 'src|header||stamp') ? 'pass' : 'fail';
      reason = 'Compared identical dependency semantics for spaced and adjacent separators';
    }
  }
} catch (error) {
  status = 'infrastructure';
  reason = error.message;
} finally {
  if (scratch) rmSync(scratch, { recursive: true, force: true });
}
console.log(JSON.stringify({ status, detail: JSON.stringify({ reason, evidence }) }));
