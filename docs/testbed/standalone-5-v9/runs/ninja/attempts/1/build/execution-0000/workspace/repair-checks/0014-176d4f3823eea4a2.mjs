import {spawnSync} from 'node:child_process';
import {mkdtempSync, writeFileSync, readFileSync, existsSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';

const entrypoint = resolve(process.argv[2], 'index.mjs');
let cwd;
let result;
try {
  cwd = mkdtempSync(join(tmpdir(), 'ninja-phony-chain-'));
  const run = (depth) => {
    const manifest = ['rule copy', '  command = cat src > $out', 'build p0: phony src'];
    for (let i = 1; i <= depth; i++) manifest.push(`build p${i}: phony p${i - 1}`);
    manifest.push(`build out${depth}: copy p${depth}`, `default out${depth}`, '');
    writeFileSync(join(cwd, 'build.ninja'), manifest.join('\n'));
    const run = spawnSync(process.execPath, [entrypoint], {cwd, encoding: 'utf8', timeout: 20000});
    if (run.error && run.error.code !== 'ETIMEDOUT') throw run.error;
    const path = join(cwd, `out${depth}`);
    return {exit: run.status, signal: run.signal, timeout: run.error?.code,
      output: existsSync(path) ? readFileSync(path, 'utf8') : null,
      diagnostic: run.stderr.trim().slice(0, 300)};
  };
  writeFileSync(join(cwd, 'src'), 'payload\n');
  const control = run(3);
  const deep = run(6000);
  const succeeded = (trial) => trial.exit === 0 && trial.output === 'payload\n';
  result = {status: succeeded(control) && succeeded(deep) ? 'pass' : 'fail',
    detail: JSON.stringify({control, deep})};
} catch (error) {
  result = {status: 'infrastructure', detail: error.message};
} finally {
  if (cwd) rmSync(cwd, {recursive: true, force: true});
}
console.log(JSON.stringify(result));
