import {existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';
import {spawnSync} from 'node:child_process';

function probe() {
  if (!process.argv[2]) return {status: 'infrastructure', detail: 'Missing target directory argument'};
  const entry = join(resolve(process.argv[2]), 'index.mjs');
  if (!existsSync(entry)) return {status: 'fail', detail: 'Target is missing index.mjs'};
  const cwd = mkdtempSync(join(tmpdir(), 'ninja-output-history-'));
  try {
    writeFileSync(join(cwd, 'pair.ninja'),
      'rule emit\n  command = echo ran >> a && echo pair > b\nbuild a b: emit\n');
    writeFileSync(join(cwd, 'single.ninja'),
      'rule emit\n  command = echo single > b\nbuild b: emit\n');
    const read = name => {
      const file = join(cwd, name);
      return existsSync(file) ? readFileSync(file, 'utf8').trim() : null;
    };
    const steps = [];
    for (const manifest of ['pair.ninja', 'pair.ninja', 'single.ninja', 'pair.ninja']) {
      const run = spawnSync(process.execPath, [entry, '-f', manifest], {
        cwd, encoding: 'utf8', timeout: 5000
      });
      if (run.error && run.error.code !== 'ETIMEDOUT') {
        return {status: 'infrastructure', detail: run.error.message};
      }
      steps.push({manifest, exit: run.status, error: run.error?.message,
        a: read('a'), b: read('b'), stderr: run.stderr?.trim()});
    }
    const expected = [['ran', 'pair'], ['ran', 'pair'], ['ran', 'single'], ['ran\nran', 'pair']];
    const pass = steps.every(({exit, a, b}, i) =>
      exit === 0 && a === expected[i][0] && b === expected[i][1]);
    return {status: pass ? 'pass' : 'fail', detail: JSON.stringify(steps)};
  } finally {
    rmSync(cwd, {recursive: true, force: true});
  }
}

let result;
try {
  result = probe();
} catch (error) {
  result = {status: 'infrastructure', detail: error.message};
}
console.log(JSON.stringify(result));
