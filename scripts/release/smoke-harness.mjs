/** Test the harness as an installed consumer, without repository source imports. */
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync, mkdirSync, writeFileSync, cpSync, rmSync, readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const temp = mkdtempSync(join(tmpdir(), 'agrestic-harness-package-'));
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const env = {...process.env, npm_config_cache: join(temp, 'cache')};
function run(command, args, cwd) {
  return execFileSync(command, args, {cwd, env, encoding:'utf8', timeout:180000, maxBuffer:16*1024*1024});
}
try {
  const tarballs = [root, join(root, 'packages/harness')].map(cwd => {
    const [pack] = JSON.parse(run(npm, ['pack','--ignore-scripts','--json','--pack-destination',temp], cwd));
    if (cwd !== root) {
      assert(pack.files.some(f => f.path === 'package.json'));
      for (const f of pack.files) assert(!/(^|\/)(node_modules|runs|\.env|\.git)(\/|$)|\.test\.mjs$/.test(f.path), `Unexpected published file: ${f.path}`);
    }
    return join(temp, pack.filename);
  });
  const consumer = join(temp, 'consumer');
  mkdirSync(consumer);
  writeFileSync(join(consumer,'package.json'), JSON.stringify({private:true,type:'module'}));
  run(npm, ['install','--offline','--ignore-scripts','--no-audit','--no-fund',...tarballs], consumer);
  assert.match(run(npm,['exec','--offline','--no','--','agrestic-harness','--help'],consumer), /resume/);
  const installed = join(consumer,'node_modules/@agrestic/harness');
  const pkg = JSON.parse(readFileSync(join(installed,'package.json')));
  assert.equal(pkg.name,'@agrestic/harness');
  cpSync(join(root,'packages/harness/test'),join(installed,'test'),{recursive:true});
  process.stdout.write(run(process.execPath,['--test','test/*.test.mjs'],installed));
  console.log('Packed harness: installed CLI and behavior tests pass outside the source repository.');
} finally {
  rmSync(temp,{recursive:true,force:true});
}
