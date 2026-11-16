import {existsSync,mkdtempSync,writeFileSync,readFileSync,unlinkSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {spawnSync} from 'node:child_process';
const target = resolve(process.argv[2], 'index.mjs');
const cwd = mkdtempSync(join(tmpdir(), 'ninja-missing-'));
let result;
try {
  if (!existsSync(target)) result = {status:'fail',detail:'Missing index.mjs'};
  else {
    writeFileSync(join(cwd,'header'),'present');
    writeFileSync(join(cwd,'build.ninja'), "rule make\n  command = printf 'ran\\n' >> $out && printf '$out: header\\n' > $out.d\n  depfile = $out.d\nbuild out: make | header\n");
    const run = () => {
      const r = spawnSync(process.execPath,[target],{cwd,encoding:'utf8',timeout:5000});
      if (r.error && r.error.code !== 'ETIMEDOUT') throw r.error;
      return {exit:r.status,diagnostic:(r.stdout+r.stderr).trim(),output:existsSync(join(cwd,'out'))?readFileSync(join(cwd,'out'),'utf8'):null};
    };
    const initial=run();
    const unchanged=run();
    unlinkSync(join(cwd,'header'));
    const missing=run();
    const ok=initial.exit===0 && initial.output==='ran\n' && unchanged.exit===0 && unchanged.output==='ran\n' && missing.exit>0 && missing.diagnostic.length>0 && missing.output==='ran\n';
    result={status:ok?'pass':'fail',detail:JSON.stringify({initial,unchanged,missing})};
  }
} catch (error) {
  result={status:'infrastructure',detail:String(error)};
} finally {
  rmSync(cwd,{recursive:true,force:true});
}
console.log(JSON.stringify(result));
