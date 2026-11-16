import {spawnSync} from 'node:child_process';
import {existsSync, mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';

const entry = resolve(process.argv[2], 'index.mjs');
const cwd = mkdtempSync(join(tmpdir(), 'ninja-cli-review-'));
const fixture = name => join(cwd, name);
const put = (name, data) => writeFileSync(fixture(name), data);
const get = name => existsSync(fixture(name)) ? readFileSync(fixture(name), 'utf8') : null;
function run(...args) {
  const r = spawnSync(process.execPath, [entry, ...args], {cwd, encoding: 'utf8', timeout: 5000});
  if (r.error && r.error.code !== 'ETIMEDOUT') throw r.error;
  return {exit: r.status, signal: r.signal, diagnostic: (r.stdout + r.stderr).trim()};
}
let result;
try {
  if (!existsSync(entry)) result = {status: 'fail', detail: 'Missing index.mjs'};
  else result = check();
} catch (e) {
  result = {status: 'infrastructure', detail: e.message};
} finally {
  rmSync(cwd, {recursive: true, force: true});
}
console.log(JSON.stringify(result));

function check() {
  put('src', 'payload\n');
  put('header', 'implicit\n');
  put('build.ninja', `rule copy
  command = cat $in > $out
build spaced: copy src | header
build adjacent: copy src|header
`);
  const control = run('spaced');
  const actual = run('adjacent');
  const spaced = get('spaced');
  const adjacent = get('adjacent');
  const pass = control.exit === 0 && spaced === 'payload\n' &&
    actual.exit === 0 && adjacent === spaced;
  return {status: pass ? 'pass' : 'fail', detail: JSON.stringify({control, actual, spaced, adjacent})};
}
