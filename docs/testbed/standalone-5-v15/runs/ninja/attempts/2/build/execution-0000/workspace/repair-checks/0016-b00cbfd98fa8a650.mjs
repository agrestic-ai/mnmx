import {spawnSync} from 'node:child_process';
import {existsSync, mkdtempSync, readFileSync, rmSync, rmdirSync, statSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';

function check() {
  if (!process.argv[2]) return {status: 'infrastructure', detail: 'Missing target directory argument'};
  const entry = join(resolve(process.argv[2]), 'index.mjs');
  if (!existsSync(entry)) return {status: 'fail', detail: 'Missing public index.mjs entrypoint'};
  const cwd = mkdtempSync(join(tmpdir(), 'ninja-directory-alias-'));
  try {
    writeFileSync(join(cwd, 'build.ninja'), [
      'rule make_dir',
      '  command = mkdir $out',
      'rule check_dir',
      '  command = test -d directory && echo ready > $out',
      'build directory: make_dir',
      'build result: check_dir directory/',
      'default result',
      '',
    ].join('\n'));
    const run = (...args) => {
      const result = spawnSync(process.execPath, [entry, ...args], {cwd, encoding: 'utf8', timeout: 5000});
      if (result.error) throw result.error;
      return {exit: result.status, signal: result.signal, diagnostic: result.stderr.trim()};
    };
    const directory = join(cwd, 'directory');
    const control = run('./directory');
    const madeDirectory = existsSync(directory) && statSync(directory).isDirectory();
    if (control.exit !== 0 || !madeDirectory) {
      return {status: 'fail', detail: JSON.stringify({control, madeDirectory})};
    }
    rmdirSync(directory);
    const dependent = run();
    const output = join(cwd, 'result');
    const content = existsSync(output) ? readFileSync(output, 'utf8') : null;
    const alias = run('directory/');
    const pass = dependent.exit === 0 && content === 'ready\n' && alias.exit === 0;
    return {status: pass ? 'pass' : 'fail', detail: JSON.stringify({control, madeDirectory, dependent, content, alias})};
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
