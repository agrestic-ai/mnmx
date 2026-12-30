/** Test the harness as an installed consumer, without repository source imports. */
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync, mkdirSync, writeFileSync, cpSync, rmSync, readFileSync, readdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const temp = mkdtempSync(join(tmpdir(), 'mnmx-harness-package-'));
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const env = {...process.env, npm_config_cache: join(temp, 'cache')};
function run(command, args, cwd, timeout = 180000) {
  return execFileSync(command, args, {cwd, env, encoding:'utf8', timeout, maxBuffer:16*1024*1024});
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
  // A Git repository without a package.json can live inside another npm project.
  // Use the published flags with the local tarballs so this check stays offline.
  const parent = join(temp, 'parent');
  const nested = join(parent, 'nested');
  mkdirSync(nested, {recursive:true});
  const original = '{"name":"parent","private":true}\n';
  writeFileSync(join(parent, 'package.json'), original);
  const install = readFileSync(join(root, 'README.md'), 'utf8')
    .match(/^npm install ((?:--prefix \. )?--save-dev --save-exact) https:\S+ https:\S+$/m);
  assert.ok(install, 'paired release install in README');
  run(npm, ['install', ...install[1].split(' '), '--offline', '--ignore-scripts', '--no-audit', '--no-fund', ...tarballs], nested);
  assert.equal(readFileSync(join(parent, 'package.json'), 'utf8'), original);
  assert.deepEqual(readdirSync(parent).sort(), ['nested', 'package.json']);
  const manifest = JSON.parse(readFileSync(join(nested, 'package.json'), 'utf8'));
  assert.deepEqual(Object.keys(manifest.devDependencies).sort(), ['@mnmx/engine', '@mnmx/harness']);
  for (const name of Object.keys(manifest.devDependencies))
    assert.equal(JSON.parse(readFileSync(join(nested, 'node_modules', name, 'package.json'), 'utf8')).name, name);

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
  const example = join(consumer,'node_modules/@mnmx/engine/examples/station-board');
  const station = join(consumer,'station');
  cpSync(example,station,{recursive:true});
  mkdirSync(join(station,'captures'));
  for (const name of ['Central','Harbor','Market']) {
    writeFileSync(join(station,'captures',name+'.svg'),run(process.execPath,['board.mjs',name],station));
  }
  assert.match(run(process.execPath,['check-delivery.mjs'],station), /dispatch-delivery/);
  const stationLoop = args => JSON.parse(run(npm,['exec','--offline','--no','--','mnmx','loop',...args],station));
  const review = stationLoop(['start','critique.config.mjs','--supervised']);
  assert.equal(review.goal.id,'board.legibility');
  assert.deepEqual(Object.keys(review.goal.acceptance),['recognition','compositing']);
  assert.match(review.goal.critique,/neglected case/);
  assert.ok(review.artifacts.some(a=>a.path === 'captures/Harbor.svg'));
  const resumed = stationLoop(['continue',review.run]);
  assert.equal(resumed.workspace,review.workspace);
  assert.equal(resumed.token,review.token);
  function respond(handoff, answer) {
    const file = join(station,'answer.json');
    writeFileSync(file,JSON.stringify({requestHash:handoff.token,...answer}));
    return stationLoop(['respond',handoff.run,'--from',file]);
  }
  const assessment = {demonstrated:null,unverified:'The smoke check did not render the sign.',build:null,evidence:[]};
  const plan = respond(resumed,{summary:'Reached the exported sign.',gap:null,nextStep:null,readyToPlan:true,
    evidence:[{path:'captures/Harbor.svg',quote:'Airport</text>'}],assessments:[],
    criteria:{recognition:assessment,compositing:assessment}});
  assert.equal(plan.stage,'plan');
  const terminal = respond(plan,{summary:'Consumer protocol check complete.',plan:[],goalProposals:[],acquire:null});
  assert.equal(terminal.run,review.run);
  assert.equal(terminal.status,'no-action');
  const installed = join(consumer,'node_modules/@mnmx/harness');
  const pkg = JSON.parse(readFileSync(join(installed,'package.json')));
  assert.equal(pkg.name,'@mnmx/harness');
  cpSync(join(root,'packages/harness/test'),join(installed,'test'),{recursive:true});
  process.stdout.write(run(process.execPath,['--test','test/*.test.mjs'],installed,900000)); // The whole suite, also on a busy machine.
  console.log('Packed harness: installed CLI and behavior tests pass outside the source repository.');
} finally {
  rmSync(temp,{recursive:true,force:true});
}
