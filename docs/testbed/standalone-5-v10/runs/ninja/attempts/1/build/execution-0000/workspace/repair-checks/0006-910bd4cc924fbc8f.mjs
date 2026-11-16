import {mkdtempSync, writeFileSync, readFileSync, rmSync, existsSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';

let cwd;
let result;
try {
  cwd = mkdtempSync(join(tmpdir(), 'ninja-output-'));
  const entry = join(resolve(process.argv[2]), 'index.mjs');
  const output = '.ninja-rebuild-state.json';
  writeFileSync(join(cwd, 'build.ninja'), [
    'rule render',
    '  command = printf payload >> $out',
    'build ordinary: render',
    'build ' + output + ': render',
    'default ordinary ' + output,
    ''
  ].join('\n'));
  const run = () => {
    const invocation = spawnSync(process.execPath, [entry], {cwd, encoding: 'utf8', timeout: 5000});
    if (invocation.error) throw invocation.error;
    return invocation;
  };
  const contents = name => existsSync(join(cwd, name)) ? readFileSync(join(cwd, name), 'utf8') : null;
  const first = run();
  const initial = [contents('ordinary'), contents(output)];
  const second = run();
  const after = [contents('ordinary'), contents(output)];
  const matches = values => values.every(value => value === 'payload');
  result = {
    status: first.status === 0 && second.status === 0 && matches(initial) && matches(after) ? 'pass' : 'fail',
    detail: JSON.stringify({exits: [first.status, second.status], initial, after, stderr: [first.stderr, second.stderr]})
  };
} catch (error) {
  result = {status: 'infrastructure', detail: String(error)};
} finally {
  if (cwd) rmSync(cwd, {recursive: true, force: true});
}
console.log(JSON.stringify(result));
