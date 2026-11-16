import {spawnSync} from 'node:child_process';
import {mkdtempSync, writeFileSync, readFileSync, rmSync, existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';

const cli = resolve(process.argv[2], 'index.mjs');
const cwd = mkdtempSync(join(tmpdir(), 'ninja-phony-review-'));
let result;
try {
  writeFileSync(join(cwd, 'build.ninja'), `rule append
  command = echo ran >> $out
build force: phony
build alias: phony force
build direct: append force
build indirect: append alias
build stable: append
default direct indirect stable
`);
  const runs = [];
  for (let i = 0; i < 2; i++) {
    const run = spawnSync(process.execPath, [cli], {cwd, encoding:'utf8', timeout:5000});
    if (run.error && run.error.code !== 'ETIMEDOUT') throw run.error;
    const contents = Object.fromEntries(['direct','indirect','stable'].map(name => {
      const file = join(cwd, name);
      return [name, existsSync(file) ? readFileSync(file,'utf8') : null];
    }));
    runs.push({exit:run.status, signal:run.signal, stderr:run.stderr, contents});
  }
  const valid = runs.every((run, i) => run.exit === 0 &&
    run.contents.stable === 'ran\n' &&
    run.contents.direct === 'ran\n'.repeat(i + 1) &&
    run.contents.indirect === 'ran\n'.repeat(i + 1));
  result = {status:valid ? 'pass' : 'fail', detail:JSON.stringify(runs)};
} catch (error) {
  result = {status:'infrastructure', detail:String(error.stack ?? error)};
} finally {
  rmSync(cwd, {recursive:true, force:true});
}
console.log(JSON.stringify(result));
