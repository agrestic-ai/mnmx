import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

function judge() {
  const entry = join(resolve(process.argv[2]), 'index.mjs');
  if (!existsSync(entry)) return {status: 'fail', detail: 'Missing index.mjs'};
  const cwd = mkdtempSync(join(tmpdir(), 'ninja-no-op-'));
  try {
    writeFileSync(join(cwd, 'build.ninja'), [
      'rule stamp',
      '  command = echo ran >> $out',
      'build ordinary: stamp',
      'build __proto__: stamp',
      'default ordinary __proto__',
      ''
    ].join('\n'));
    const run = () => {
      const result = spawnSync(process.execPath, [entry, '-j', '1'], {cwd, encoding: 'utf8', timeout: 5000});
      if (result.error) throw result.error;
      return result.status;
    };
    const read = name => existsSync(join(cwd, name)) ? readFileSync(join(cwd, name), 'utf8') : null;
    const first = run();
    const before = ['ordinary', '__proto__'].map(read);
    if (first !== 0 || before.some(value => value !== 'ran\n')) {
      return {status: 'fail', detail: 'Initial build exit ' + first + ', outputs ' + JSON.stringify(before)};
    }
    const second = run();
    const after = ['ordinary', '__proto__'].map(read);
    return {
      status: second === 0 && after.every(value => value === 'ran\n') ? 'pass' : 'fail',
      detail: 'Initial exit 0 with one line in each output. Unchanged rebuild exit ' + second +
        ', ordinary=' + JSON.stringify(after[0]) + ', __proto__=' + JSON.stringify(after[1])
    };
  } finally {
    rmSync(cwd, {recursive: true, force: true});
  }
}

let result;
try { result = judge(); } catch (error) { result = {status: 'infrastructure', detail: String(error)}; }
console.log(JSON.stringify(result));
