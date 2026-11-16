import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const target = resolve(process.argv[2], 'index.mjs');
function probe() {
  if (!existsSync(target)) return {status:'fail', detail:'Missing index.mjs'};
  const cwd = mkdtempSync(join(tmpdir(), 'ninja-sibling-'));
  const file = name => join(cwd, name);
  function run() {
    const r = spawnSync(process.execPath, [target], {cwd, encoding:'utf8', timeout:5000});
    if (r.error && r.error.code !== 'ETIMEDOUT') throw r.error;
    return {exit:r.status, error:r.error?.code, diagnostic:r.stderr.trim()};
  }
  function read(name) {
    return existsSync(file(name)) ? readFileSync(file(name), 'utf8') : null;
  }
  try {
    writeFileSync(file('build.ninja'), [
      'rule pair', '  command = printf old > a && printf old > b',
      'rule copy', '  command = cat $in > $out',
      'build a b: pair', 'build final: copy b', 'default final', ''
    ].join('\n'));
    const initial = run();
    const first = [read('a'), read('b'), read('final')];
    const now = Date.now()/1000;
    utimesSync(file('a'), now-60, now-60);
    utimesSync(file('b'), now-60, now-60);
    utimesSync(file('final'), now-40, now-40);
    const clean = run();
    const before = read('final');
    writeFileSync(file('b'), 'new');
    utimesSync(file('b'), now-20, now-20);
    const changed = run();
    const after = [read('a'), read('b'), read('final')];
    const pass = initial.exit === 0 && first.every(x => x === 'old') &&
      clean.exit === 0 && before === 'old' && changed.exit === 0 &&
      after[0] === 'old' && after[1] === 'new' && after[2] === 'new';
    return {status:pass?'pass':'fail', detail:JSON.stringify({initial,first,clean,before,changed,after})};
  } finally {
    rmSync(cwd, {recursive:true, force:true});
  }
}
let result;
try { result = probe(); }
catch (error) { result = {status:'infrastructure', detail:String(error)}; }
console.log(JSON.stringify(result));
