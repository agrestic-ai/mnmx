/** Test the harness as an installed consumer, without repository source imports. */
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync, mkdirSync, writeFileSync, cpSync, rmSync, readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const temp = mkdtempSync(join(tmpdir(), 'mnmx-harness-package-'));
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
  assert.match(run(npm,['exec','--offline','--no','--','mnmx-harness','--help'],consumer), /resume/);
  writeFileSync(join(consumer,'goals.json'), JSON.stringify([{id:'install',statement:'The paired package loads.',
    owner:'role:maintainer',nextReview:{on:'upgrade'},critique:'Can the current session drive a review?'}]));
  writeFileSync(join(consumer,'review.json'), JSON.stringify({version:1,source:'.',bundle:'.',candidate:{include:['package.json']}}));
  const doctor = JSON.parse(run(npm,['exec','--offline','--no','--','mnmx','loop','doctor','review.json','--smoke'],consumer));
  assert.equal(doctor.ok,true);
  assert.equal(doctor.smoke,'no-action');
  assert.deepEqual(Object.keys(doctor.files),['package.json']);
  assert.match(doctor.engineRevision,/^[a-f0-9]{64}$/);
  const scheduled = JSON.parse(run(npm,['exec','--offline','--no','--','mnmx','loop','start','review.json','--supervised','--key','release-smoke'],consumer));
  const diagnosis = JSON.parse(run(npm,['exec','--offline','--no','--','mnmx','loop','doctor','--run',scheduled.run],consumer));
  assert.equal(diagnosis.token,scheduled.token);
  const continuation = JSON.parse(run(npm,['exec','--offline','--no','--','mnmx','loop','continue',scheduled.run],consumer));
  assert.equal(continuation.token,scheduled.token);
  const installed = join(consumer,'node_modules/@mnmx/harness');
  const pkg = JSON.parse(readFileSync(join(installed,'package.json')));
  assert.equal(pkg.name,'@mnmx/harness');
  cpSync(join(root,'packages/harness/test'),join(installed,'test'),{recursive:true});
  process.stdout.write(run(process.execPath,['--test','test/*.test.mjs'],installed));
  console.log('Packed harness: installed CLI and behavior tests pass outside the source repository.');
} finally {
  rmSync(temp,{recursive:true,force:true});
}
