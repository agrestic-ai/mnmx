import {mkdtempSync, writeFileSync, readFileSync, utimesSync, rmSync, existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';
import {spawnSync} from 'node:child_process';

const fixture = mkdtempSync(join(tmpdir(), 'ninja-phony-'));
let result;
try {
  const entry = resolve(process.argv[2], 'index.mjs');
  const run = () => {
    const child = spawnSync(process.execPath, [entry], {cwd: fixture, encoding: 'utf8', timeout: 5000});
    if (child.error) throw child.error;
    return child;
  };
  const file = name => join(fixture, name);
  const put = (name, data) => writeFileSync(file(name), data);
  const stamp = (name, age) => {
    const time = new Date(Date.now() - age);
    utimesSync(file(name), time, time);
  };
  put('build.ninja', 'rule copy\n  command = cp source out\nbuild alias1: phony source\nbuild alias2: phony alias1\nbuild out: copy alias2\n');
  put('source', 'first');
  stamp('source', 90000);
  const initial = run();
  if (initial.status !== 0 || !existsSync(file('out')) || readFileSync(file('out'), 'utf8') !== 'first') {
    result = {status:'fail', detail:`Initial build failed to copy first content (exit ${initial.status}): ${initial.stderr}`};
  } else {
    stamp('out', 60000);
    put('source', 'second');
    stamp('source', 30000);
    const changed = run();
    const actual = existsSync(file('out')) ? readFileSync(file('out'), 'utf8') : null;
    result = {status:changed.status === 0 && actual === 'second' ? 'pass' : 'fail', detail:`Initial content first; after updating source through two phony aliases, exit ${changed.status} and out contains ${JSON.stringify(actual)}`};
  }
} catch (error) {
  result = {status:'infrastructure', detail:String(error)};
} finally {
  rmSync(fixture, {recursive:true, force:true});
}
console.log(JSON.stringify(result));
