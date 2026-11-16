import {spawnSync} from 'node:child_process';
import {existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';

function check() {
  const entry = resolve(process.argv[2], 'index.mjs');
  if (!existsSync(entry)) return {status: 'fail', detail: 'Missing index.mjs'};
  const cwd = mkdtempSync(join(tmpdir(), 'ninja-epoch-'));
  try {
    writeFileSync(join(cwd, 'build.ninja'), `rule stamp
  command = printf 'ran\\n' >> $out && TZ=UTC touch -t ${'\u0024'}date $out
build control: stamp
  date = 197001020000
build epoch: stamp
  date = 197001010000
`);
    const runs = [];
    for (let i = 0; i < 2; i++) {
      const run = spawnSync(process.execPath, [entry], {cwd, encoding: 'utf8', timeout: 5000});
      if (run.error && run.error.code !== 'ETIMEDOUT') throw run.error;
      const outputs = Object.fromEntries(['control', 'epoch'].map(name => {
        const file = join(cwd, name);
        return [name, existsSync(file) ? {text: readFileSync(file, 'utf8'), mtimeMs: statSync(file).mtimeMs} : null];
      }));
      runs.push({exit: run.status, timedOut: run.error?.code === 'ETIMEDOUT', stderr: run.stderr, ...outputs});
    }
    const pass = runs.every(run => run.exit === 0 &&
      run.control?.text === 'ran\n' && run.control.mtimeMs === 86400000 &&
      run.epoch?.text === 'ran\n' && run.epoch.mtimeMs === 0);
    return {status: pass ? 'pass' : 'fail', detail: JSON.stringify(runs)};
  } finally {
    rmSync(cwd, {recursive: true, force: true});
  }
}

let result;
try {
  result = check();
} catch (error) {
  result = {status: 'infrastructure', detail: String(error)};
}
console.log(JSON.stringify(result));
