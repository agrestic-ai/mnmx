import {existsSync,mkdtempSync,writeFileSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {spawnSync} from 'node:child_process';

const target = resolve(process.argv[2], 'index.mjs');
const cwd = mkdtempSync(join(tmpdir(), 'ninja-input-'));
let result;
try {
  if (!existsSync(target)) result = {status:'fail',detail:'Missing index.mjs'};
  else {
    const source = '.ninja-rebuild-state.json';
    const payload = 'user-owned input\n';
    writeFileSync(join(cwd, source), payload);
    writeFileSync(join(cwd, 'build.ninja'), 'rule copy\n  command = cp $in $out\nbuild out: copy '+source+'\n');
    const runs = [];
    for (let i=0;i<2;i++) {
      const run = spawnSync(process.execPath,[target],{cwd,encoding:'utf8',timeout:5000});
      if (run.error && run.error.code !== 'ETIMEDOUT') throw run.error;
      const read = name => existsSync(join(cwd,name)) ? readFileSync(join(cwd,name),'utf8') : null;
      runs.push({exit:run.status,signal:run.signal,input:read(source),output:read('out'),stderr:run.stderr});
    }
    result = {status:runs.every(r=>r.exit===0 && r.input===payload && r.output===payload)?'pass':'fail',detail:JSON.stringify(runs)};
  }
} catch (error) {
  result = {status:'infrastructure',detail:String(error)};
} finally {
  rmSync(cwd,{recursive:true,force:true});
}
console.log(JSON.stringify(result));
