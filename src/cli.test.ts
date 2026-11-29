import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdirSync,mkdtempSync,readFileSync,writeFileSync,rmSync,existsSync,symlinkSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {promisify} from 'node:util';
import {execFile,execFileSync,spawnSync} from 'node:child_process';

const cli=fileURLToPath(new URL('./cli.ts',import.meta.url));
function invoke(directory: string,args: string[]){return spawnSync(process.execPath,[cli,...args],{cwd:directory,encoding:'utf8',timeout:15000});}
function temporary(run:(directory:string)=>void){const directory=mkdtempSync(join(tmpdir(),'mnmx-cli-'));try{run(directory);}finally{rmSync(directory,{recursive:true,force:true});}}

function git(dir: string,...args: string[]) {
 return execFileSync('git',['-C',dir,...args],{encoding:'utf8'}).trim();
}
function commit(dir: string) {
 git(dir,'add','--all');
 git(dir,'-c','user.name=Pilot test','-c','user.email=test@example.invalid','commit','--allow-empty','-qm','candidate');
 return git(dir,'rev-parse','HEAD');
}
function project(dir: string) {git(dir,'init','-q');return commit(dir);}

test('CLI help, version and usage do not execute a project config',()=>temporary(directory=>{
 writeFileSync(join(directory,'mnmx.config.mjs'),`throw Error('config executed');`);
 const help=invoke(directory,['--help']);assert.equal(help.status,0);assert.match(help.stdout,/submit GOAL/);
 const version=invoke(directory,['--version']);assert.equal(version.status,0);assert.match(version.stdout,/^\d+\.\d+\.\d+/);
 const invalid=invoke(directory,['destroy']);assert.equal(invalid.status,2);assert.match(JSON.parse(invalid.stderr).error,/Usage/);
 assert.equal(invoke(directory,['read','demo','--config']).status,2);
}));

test('CLI missing-config advice distinguishes the selected file from its dependencies',()=>temporary(directory=>{
 const missing=invoke(directory,['read','demo']);
 assert.equal(missing.status,2);
 const message=JSON.parse(missing.stderr).error;
 assert.match(message,/project directory/);
 assert.match(message,/--config PATH/);
 assert.match(message,/mnmx init/);
 assert.ok(!message.includes(directory));
 const custom=invoke(directory,['read','demo','--config','local.mjs']);
 assert.equal(custom.status,2);
 assert.match(JSON.parse(custom.stderr).error,/local\.mjs.*--config/);
 writeFileSync(join(directory,'local.mjs'),"import './missing-dependency.mjs';");
 const nested=invoke(directory,['read','demo','--config','local.mjs']);
 assert.equal(nested.status,2);
 const nestedMessage=JSON.parse(nested.stderr).error;
 assert.match(nestedMessage,/local\.mjs/);
 assert.match(nestedMessage,/missing-dependency\.mjs/);
 assert.match(nestedMessage,/Restore the dependency or correct the import/);
 assert.ok(!nestedMessage.includes(directory));
 assert.doesNotMatch(nestedMessage,/Cannot find module|imported from/);
 writeFileSync(join(directory,'local.mjs'),"throw Error('private exception details');");
 const thrown=invoke(directory,['read','demo','--config','local.mjs']);
 assert.equal(thrown.status,2);
 const thrownMessage=JSON.parse(thrown.stderr).error;
 assert.match(thrownMessage,/local\.mjs.*Check the selected config and its imports/);
 assert.doesNotMatch(thrownMessage,/private exception details/);
 assert.ok(!thrownMessage.includes(directory));
}));

test('CLI init works without an installed package, never overwrites and absent evidence stays unknown',()=>temporary(directory=>{
 project(directory);
 const initialized=invoke(directory,['init']);assert.equal(initialized.status,0,initialized.stderr);assert.equal(JSON.parse(initialized.stdout).mode,'git-pilot');
 const config=readFileSync(join(directory,'mnmx.config.mjs'),'utf8');assert.equal(invoke(directory,['init']).status,2);assert.equal(readFileSync(join(directory,'mnmx.config.mjs'),'utf8'),config);
 const read=invoke(directory,['read','demo']);assert.equal(read.status,0,read.stderr);assert.equal(JSON.parse(read.stdout).goal.id,'demo');
 const checked=invoke(directory,['check','demo']);assert.equal(checked.status,1,checked.stderr);assert.equal(JSON.parse(checked.stdout).verdict,'unknown');
 const submitted=invoke(directory,['submit','demo']);assert.equal(submitted.status,1,submitted.stderr);assert.equal(JSON.parse(submitted.stdout).kind,'reject');
}));

test('starter requires a first commit and recovers after one is created',()=>temporary(directory=>{
 git(directory,'init','-q');
 const check=(result: ReturnType<typeof invoke>, advice: RegExp)=>{
   assert.equal(result.status,2,result.stderr);
   const message=JSON.parse(result.stderr).error;
   assert.match(message,/first commit/i);assert.match(message,advice);
   assert.ok(!result.stderr.includes(directory));
   assert.doesNotMatch(result.stderr,/rev-parse|HEAD\^|fatal:|Command failed/);
 };
 check(invoke(directory,['init']),/rerun mnmx init/);
 assert.equal(existsSync(join(directory,'mnmx.config.mjs')),false);
 assert.equal(existsSync(join(directory,'.git','mnmx-pilot')),false);
 commit(directory);
 const initialized=invoke(directory,['init']);assert.equal(initialized.status,0,initialized.stderr);
 git(directory,'update-ref','-d','HEAD');
 check(invoke(directory,['read','demo']),/retry your starter command/);
 commit(directory);
 const read=invoke(directory,['read','demo']);assert.equal(read.status,0,read.stderr);
 assert.equal(JSON.parse(read.stdout).goal.id,'demo');
}));

test('starter evaluates committed files even with opposite worktree contents and keeps both decisions',()=>temporary(directory=>{
 project(directory);
 assert.equal(invoke(directory,['init']).status,0);
 writeFileSync(join(directory,'package.json'),JSON.stringify({scripts:{test:'node check.cjs'}}));
 writeFileSync(join(directory,'check.cjs'),"process.exitCode = require('fs').readFileSync('setting','utf8') === 'ok' ? 0 : 1;");
 const setting=join(directory,'setting');
 writeFileSync(setting,'ok');const good=commit(directory);
 writeFileSync(setting,'broken');
 const check=invoke(directory,['check','demo']);assert.equal(check.status,0,check.stderr);assert.equal(JSON.parse(check.stdout).candidate,good);
 const pass=invoke(directory,['submit','demo']);assert.equal(pass.status,0,pass.stderr);assert.equal(JSON.parse(pass.stdout).head,good);
 const bad=commit(directory);writeFileSync(setting,'ok');
 const fail=invoke(directory,['submit','demo']);assert.equal(fail.status,1,fail.stderr);assert.equal(JSON.parse(fail.stdout).kind,'reject');
 assert.equal(git(directory,'rev-parse','HEAD'),bad);assert.equal(readFileSync(setting,'utf8'),'ok');
 const read=invoke(directory,['read','demo']);assert.equal(read.status,0,read.stderr);assert.equal(JSON.parse(read.stdout).latest.kind,'reject');
 const decisionId = JSON.parse(pass.stdout).decisionIds.demo;
 const adapterPath = join(directory,'outcome.mjs');
 writeFileSync(adapterPath,`export default ({localPilot}) => ({...localPilot(process.cwd()), applicationEvents(id) {
   return [{id:'job-3798',status:'provider-completed',at:'2026-11-28T20:00:00Z',identifiers:{decision:id}}];
 }});`);
 const inspected = invoke(directory,['outcome','demo',decisionId,'--config',adapterPath]);
 assert.equal(inspected.status,0,inspected.stderr);
 const timeline = JSON.parse(inspected.stdout);
 assert.equal(timeline.decisionId,decisionId);
 assert.equal(timeline.events[0].identifiers.decision,decisionId);
 assert.equal(timeline.terminal,false);
 const state=join(directory,'.git','mnmx-pilot'),copy=join(directory,'reader.git');
 git(directory,'clone','--mirror',join(state,'audit.git'),copy);
 for(const [sha,verdict] of [[good,'pass'],[bad,'fail']] as const){
   const replay=invoke(directory,['pilot','replay',copy,join(state,'public.json'),'demo',sha,'local-'+verdict]);
   assert.equal(replay.status,0,replay.stderr);assert.equal(JSON.parse(replay.stdout).verdict,verdict);
 }
}));

test('CI receipts preserve failures and missing evidence, survive retries, and report damaged evidence',()=>temporary(directory=>{
 const sha=project(directory), state=join(directory,'pilot'),audit=join(state,'audit.git');
 assert.equal(invoke(directory,['pilot','init',state]).status,0);
 assert.equal(invoke(directory,['pilot','init',state]).status,2);
 for(const result of ['pass','fail','unknown']){
   const args=['pilot','record',state,directory,sha,'run-'+result,result];
   for(let i=0;i<2;i++){
     const recorded=invoke(directory,args);assert.equal(recorded.status,0,recorded.stderr);assert.equal(JSON.parse(recorded.stdout).verdict,result);
   }
   const read=invoke(directory,['pilot','replay',audit,join(state,'public.json'),'pilot.ci',sha,'run-'+result]);
   assert.equal(read.status,0,read.stderr);assert.equal(JSON.parse(read.stdout).verdict,result);
 }
 assert.equal(git(audit,'rev-list','--count','refs/records/pilot.ci'),'3');
 assert.equal(invoke(directory,['pilot','record',state,directory,sha,'run-pass','fail']).status,2);
 const passRecord=JSON.parse(git(audit,'show','refs/records/pilot.ci~2:record.json'));
 git(audit,'update-ref','-d','refs/inputs/'+passRecord.inputs[0]);
 assert.equal(invoke(directory,['pilot','replay',audit,join(state,'public.json'),'pilot.ci',sha,'run-pass']).status,2);
}));

test('CLI config selection and target validation reject accidental broader submissions',()=>temporary(directory=>{
 project(directory);
 assert.equal(invoke(directory,['--config','demo.mjs','init']).status,0);
 const read=invoke(directory,['read','demo','--config','demo.mjs']);assert.equal(read.status,0,read.stderr);
 writeFileSync(join(directory,'wrong.mjs'),`import demo from './demo.mjs'; export default async api => {const adapter=await demo(api);const submission=adapter.submission;adapter.submission=async id=>({...await submission(id),goal:'other'});return adapter;};`);
 const wrong=invoke(directory,['check','demo','--config','wrong.mjs']);assert.equal(wrong.status,2);assert.match(JSON.parse(wrong.stderr).error,/exactly the requested goal/);
 writeFileSync(join(directory,'bad.mjs'),'export default {};');assert.equal(invoke(directory,['read','demo','--config','bad.mjs']).status,2);
}));


test('CLI executes through a package-manager bin symlink',()=>temporary(directory=>{
 const linked=join(directory,'mnmx');symlinkSync(cli,linked);
 const result=spawnSync(process.execPath,[linked,'--version'],{cwd:directory,encoding:'utf8',timeout:15000});
 assert.equal(result.status,0,result.stderr);assert.match(result.stdout,/^\d+\.\d+\.\d+/);
}));

test('check exits 1 for a failed measurement even when an override is eligible',()=>temporary(directory=>{
 writeFileSync(join(directory,'mnmx.config.mjs'),`export default { engine: { read() {}, submit() {}, check() { return { verdict: 'fail', overrideEligibility: { eligible: true, reasons: [] } }; } }, submission(goal) { return { goal }; } };`);
 const checked=invoke(directory,['check','demo']);
 assert.equal(checked.status,1,checked.stderr);
 assert.deepEqual(JSON.parse(checked.stdout).overrideEligibility,{eligible:true,reasons:[]});
}));

test('JSON stdin dispatches literal argv and streams the existing decision and exit code', () => temporary(directory => {
  const config = 'adapter with spaces.mjs';
  writeFileSync(join(directory, config), `export default {
    engine: {read() {}, submit() { throw Error('unexpected submit'); },
      check() { console.error('checking'); return {verdict: 'fail', message: 'line one\\nline two'}; }},
    submission(goal) { return {goal}; }
  };`);
  const args = ['check', 'demo', '--config', config];
  const child = spawnSync(process.execPath, [cli, '--json', '-'], {
    cwd: directory, encoding: 'utf8', input: JSON.stringify({args}),
  });
  assert.equal(child.status, 1, child.stderr);
  assert.match(child.stderr, /checking/);
  const events = child.stdout.trimEnd().split('\n').map(line => JSON.parse(line));
  assert.deepEqual(events[0], {version: 1, type: 'started', args});
  assert.deepEqual(events.slice(1, -1).map(event => event.data.stage), ['load-config', 'prepare-submission', 'check']);
  assert.deepEqual(events.at(-1), {version: 1, type: 'result', exitCode: 1, result: {verdict: 'fail', message: 'line one\nline two'}});
}));

test('JSON errors are terminal stdout events and malformed requests never dispatch', () => temporary(directory => {
  for (const input of ['{', 'null', '{"args":[2]}', '{"args":["init"],"unexpected":true}', '{}\n{}']) {
    const child = spawnSync(process.execPath, [cli, '--json', '-'], {cwd: directory, encoding: 'utf8', input});
    assert.equal(child.status, 2);
    const event = JSON.parse(child.stdout);
    assert.equal(event.type, 'error');
    assert.equal(event.exitCode, 2);
    assert.match(event.error, /args array/);
  }
  const read = invoke(directory, ['--json', 'read', 'demo']);
  assert.equal(read.status, 2);
  const last = JSON.parse(read.stdout.trimEnd().split('\n').at(-1)!);
  assert.equal(last.type, 'error');
  assert.match(last.error, /Cannot find mnmx.config.mjs/);
  const help = invoke(directory, ['--json', '--help']);
  assert.equal(help.status, 0);
  assert.ok(JSON.parse(help.stdout.trimEnd().split('\n').at(-1)!).result.commands.some((c: {usage: string}) => c.usage.startsWith('read ')));
}));


test('independent CLI processes claim one Git-backed item and replay its completion', async t => {
 const directory=mkdtempSync(join(tmpdir(),'mnmx-cli-queue-'));
 t.after(()=>rmSync(directory,{recursive:true,force:true}));
 project(directory);
 assert.equal(invoke(directory,['init']).status,0);
 writeFileSync(join(directory,'package.json'),JSON.stringify({scripts:{test:'node -v'}}));
 commit(directory);
 writeFileSync(join(directory,'mnmx.config.mjs'),`export default ({localPilot}) => {
   const app=localPilot(process.cwd());
   return {...app, queue: goal => ({goal, actor:app.actor, why:'Verify delivery', items:[{id:'231',expects:'CI passes'}]})};
 };`);
 const compete=async () => {
   try { return JSON.parse((await promisify(execFile)(process.execPath,[cli,'claim-next','demo'],{cwd:directory})).stdout); }
   catch (error) {
     const failure=error as {code:number;stdout:string;stderr:string};
     assert.equal(failure.code,1,failure.stderr);
     return JSON.parse(failure.stdout);
   }
 };
 const responses=await Promise.all([compete(),compete()]);
 assert.deepEqual(responses.map(r=>r.status).sort(),['claimed','held']);
 const winner=responses.find(r=>r.status==='claimed');
 const args=['submit','demo','--item',winner.item.id,'--claim-token',winner.token];
 const result=invoke(directory,args);
 assert.equal(result.status,0,result.stderr);
 assert.equal(JSON.parse(result.stdout).records[0].queueItem,'231');
 assert.deepEqual(invoke(directory,args).stdout,result.stdout);
 const next=invoke(directory,['claim-next','demo']);
 assert.equal(next.status,1);
 assert.deepEqual(JSON.parse(next.stdout),{status:'empty'});
});

test('init --goals adopts existing project goals and preserves a custom engine adapter on repeat',()=>temporary(directory=>{
 project(directory);
 const goals=[{id:'user.goal',owner:'op:ada',statement:'Deliver the project outcome',nextReview:{on:'release'}}];
 mkdirSync(join(directory,'goals'));
 writeFileSync(join(directory,'goals/goals.json'),JSON.stringify(goals));
 const custom='export default () => {throw Error("custom adapter")};';
 writeFileSync(join(directory,'mnmx.config.mjs'),custom);
 for(let i=0;i<2;i++){
   const result=invoke(directory,['init','--goals']);
   assert.equal(result.status,0,result.stderr);
   assert.deepEqual(JSON.parse(result.stdout).eligible,['user.goal']);
 }
 assert.equal(readFileSync(join(directory,'mnmx.config.mjs'),'utf8'),custom);
 assert.equal(readFileSync(join(directory,'goals/goals.json'),'utf8'),JSON.stringify(goals));
 assert.equal(JSON.parse(readFileSync(join(directory,'mnmx/loop.json'),'utf8')).bundle,'../goals');
}));
