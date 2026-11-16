import {mkdtempSync, writeFileSync, readFileSync, rmSync, existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';
import {spawnSync} from 'node:child_process';

const entry = join(resolve(process.argv[2]), 'index.mjs');
function check() {
  if (!existsSync(entry)) return {status:'fail', detail:'Missing index.mjs'};
  const cwd = mkdtempSync(join(tmpdir(), 'ninja-manifest-switch-'));
  try {
    for (const value of ['alpha', 'beta']) {
      writeFileSync(join(cwd, value + '.ninja'),
        'rule write\n  command = echo ' + value + ' > $out\nbuild out: write\n');
    }
    const steps = [];
    for (const value of ['alpha', 'beta', 'alpha']) {
      const run = spawnSync(process.execPath, [entry, '-f', value + '.ninja'], {
        cwd, encoding:'utf8', timeout:5000, killSignal:'SIGKILL'
      });
      if (run.error && run.error.code !== 'ETIMEDOUT') throw run.error;
      const output = join(cwd, 'out');
      steps.push({manifest:value, exit:run.status, signal:run.signal,
        content:existsSync(output) ? readFileSync(output, 'utf8').trim() : null,
        stderr:run.stderr});
    }
    const pass = steps.every(step => step.exit === 0 && step.content === step.manifest);
    return {status:pass ? 'pass' : 'fail', detail:JSON.stringify(steps)};
  } finally {
    rmSync(cwd, {recursive:true, force:true});
  }
}
let result;
try { result = check(); }
catch (error) { result = {status:'infrastructure', detail:String(error)}; }
console.log(JSON.stringify(result));
