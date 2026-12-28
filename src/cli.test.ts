import test from 'node:test';
import assert from 'node:assert/strict';
import {utimesSync,mkdirSync,mkdtempSync,readFileSync,writeFileSync,rmSync,existsSync,symlinkSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {promisify} from 'node:util';
import {execFile,execFileSync,spawnSync} from 'node:child_process';

const cli=fileURLToPath(new URL('./cli.ts',import.meta.url));
function invoke(directory: string,args: string[],env?: NodeJS.ProcessEnv){return spawnSync(process.execPath,[cli,...args],{cwd:directory,encoding:'utf8',timeout:15000,...(env&&{env})});}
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

test('project create, show, read and claim use the child lineage and queue',()=>temporary(directory=>{
 project(directory);
 const initialized=invoke(directory,['init']);assert.equal(initialized.status,0,initialized.stderr);
 const path='packages/search index', child=join(directory,path);
 const args=['project','create',path,'--outcome','demo','--statement','Users can find indexed content.'];
 const created=invoke(directory,args);assert.equal(created.status,0,created.stderr);
 const summary=JSON.parse(created.stdout);
 assert.equal(summary.created,true);
 assert.equal(summary.outcome,'demo');
 assert.equal(summary.parent,summary.lineage[0].project);
 assert.deepEqual(summary.lineage.map((entry:{goalIds:string[]})=>entry.goalIds),[['project.behavior','project.verification'],['demo']]);
 assert.deepEqual(summary.queue.eligible,['demo']);
 assert.equal(summary.controls.length,4);
 const rootGoal=summary.goals.find((definition:{id:string})=>definition.id==='project.behavior');
 assert.equal(rootGoal.inherited,true);
 assert.equal(rootGoal.project,summary.parent);
 assert.ok(rootGoal.acceptance['ordinary-use']);
 const childGoal=summary.goals.find((definition:{id:string})=>definition.id==='demo');
 assert.equal(childGoal.inherited,false);
 assert.equal(childGoal.acceptance.outcome,'Users can find indexed content.');
 assert.match(childGoal.critique,/\?$/);
 const localConfig=JSON.parse(readFileSync(join(child,'mnmx','loop.json'),'utf8'));
 assert.equal(localConfig.parent,join('..','..'));
 const shown=invoke(child,['--json','project','show']);assert.equal(shown.status,0,shown.stderr);
 assert.equal(summary.pilot,undefined);
 const {created:_,...description}=summary;
 assert.deepEqual(JSON.parse(shown.stdout.trimEnd().split('\n').at(-1)!).result,description);
 const read=invoke(child,['read','demo']);assert.equal(read.status,0,read.stderr);
 assert.equal(JSON.parse(read.stdout).goal.statement,'Users can find indexed content.');
 const inherited=invoke(child,['read','project.behavior']);assert.equal(inherited.status,0,inherited.stderr);
 assert.equal(JSON.parse(inherited.stdout).goal.id,'project.behavior');
 const claimed=invoke(child,['claim-next','project.queue']);assert.equal(claimed.status,0,claimed.stderr);
 assert.equal(JSON.parse(claimed.stdout).item.id,'demo');
 const parentClaim=invoke(directory,['claim-next','project.queue']);assert.equal(parentClaim.status,0,parentClaim.stderr);
 assert.equal(JSON.parse(parentClaim.stdout).item.id,'project.behavior');

 const goalPath=join(child,'mnmx','goals.json');
 const specs=JSON.parse(readFileSync(goalPath,'utf8'));
 specs[0].acceptance.outcome='A query returns its indexed matching page.';
 const edited=JSON.stringify(specs);
 writeFileSync(goalPath,edited);
 const retry=invoke(directory,args);assert.equal(retry.status,0,retry.stderr);
 assert.equal(JSON.parse(retry.stdout).created,false);
 assert.equal(readFileSync(goalPath,'utf8'),edited);
 assert.equal(invoke(child,['claim-next','project.queue']).status,1);

 const added=invoke(child,['project','create','ranking','--outcome','search.ranking','--statement','Matching titles rank first.']);
 assert.equal(added.status,0,added.stderr);
 assert.deepEqual(JSON.parse(added.stdout).lineage.map((entry:{outcome?:string})=>entry.outcome ?? null),[null,'demo','search.ranking']);
 specs[0].state='finished';
 writeFileSync(goalPath,JSON.stringify(specs));
 const finished=invoke(join(child,'ranking'),['project','show']);assert.equal(finished.status,0,finished.stderr);
 assert.equal(JSON.parse(finished.stdout).active,false);
 assert.deepEqual(JSON.parse(finished.stdout).queue.eligible,[]);
 const empty=invoke(join(child,'ranking'),['claim-next','project.queue']);assert.equal(empty.status,1,empty.stderr);
 assert.equal(JSON.parse(empty.stdout).status,'empty');
}));

test('project create rejects path escapes, conflicting definitions and file collisions without overwriting',()=>temporary(directory=>{
 project(directory);
 const create=(path:string,id='tools.outcome',statement='Tools handle their input.') =>
   invoke(directory,['project','create',path,'--outcome',id,'--statement',statement]);
 assert.equal(create('child').status,2);
 assert.equal(existsSync(join(directory,'child')),false);
 assert.equal(invoke(directory,['init']).status,0);
 for (const path of ['.','../outside','.git/refs/outside']) assert.equal(create(path).status,2);
 assert.equal(existsSync(join(directory,'.git','refs','outside')),false);
 assert.equal(create('bad-id','bad/id').status,2);
 assert.equal(create('dup-id','project.behavior').status,2);
 assert.equal(create('queue-id','project.queue').status,2);
 assert.equal(existsSync(join(directory,'bad-id')),false);
 const collision=join(directory,'conflict');
 mkdirSync(collision);
 writeFileSync(join(collision,'mnmx.config.mjs'),'user config');
 assert.equal(create(collision).status,2);
 assert.equal(readFileSync(join(collision,'mnmx.config.mjs'),'utf8'),'user config');
 assert.equal(existsSync(join(collision,'mnmx')),false);
 mkdirSync(join(collision,'mnmx'));
 symlinkSync(join(collision,'missing'),join(collision,'mnmx','goals.json'));
 assert.equal(create(collision).status,2);
 assert.equal(existsSync(join(collision,'mnmx','loop.json')),false);
 symlinkSync(collision,join(directory,'redirect'),'dir');
 assert.equal(create('redirect/child').status,2);
 assert.equal(existsSync(join(collision,'child')),false);
 const nestedGit=join(directory,'other-repo');mkdirSync(nestedGit);project(nestedGit);
 assert.equal(create('other-repo/child').status,2);
 assert.equal(existsSync(join(nestedGit,'child')),false);
 const created=create('child');assert.equal(created.status,0,created.stderr);
 const childGoals=join(directory,'child','mnmx','goals.json');
 const original=readFileSync(childGoals,'utf8');
 assert.equal(create('child','alternate').status,2);
 assert.equal(create('child','tools.outcome','Different statement.').status,2);
 assert.equal(readFileSync(childGoals,'utf8'),original);
 symlinkSync('mnmx',join(directory,'bundle-alias'),'dir');
 writeFileSync(join(directory,'mnmx/loop.json'),JSON.stringify({version:1,bundle:'../bundle-alias'}));
 assert.match(create('another-child').stderr,/direct paths/);
 assert.equal(existsSync(join(directory,'another-child')),false);
 writeFileSync(join(directory,'mnmx/loop.json'),JSON.stringify({version:1,bundle:join(directory,'mnmx')}));
 assert.match(create('another-child').stderr,/relative bundle path/);
 assert.equal(existsSync(join(directory,'another-child')),false);
}));

test('concurrent project creation publishes one complete definition and identical retries share it',async t=>{
 const directory=mkdtempSync(join(tmpdir(),'mnmx-cli-create-'));
 t.after(()=>rmSync(directory,{recursive:true,force:true}));
 project(directory);
 assert.equal(invoke(directory,['init']).status,0);
 const create=async (statement:string)=>{
   try {
     const {stdout}=await promisify(execFile)(process.execPath,
       [cli,'project','create','child','--outcome','child.outcome','--statement',statement],{cwd:directory});
     return JSON.parse(stdout);
   } catch (error) {
     const failure=error as {code:number;stderr:string};
     assert.equal(failure.code,2,failure.stderr);
     assert.match(JSON.parse(failure.stderr).error,/already exists/);
     return null;
   }
 };
 const statements=['The first definition.','A competing definition.'];
 const results=await Promise.all([create(statements[0]!),create(statements[0]!),create(statements[1]!)]);
 assert.equal(results.filter(result=>result?.created === true).length,1);
 const winner=results.findIndex(result=>result?.created === true);
 assert.equal(results[2] === null,winner !== 2);
 const statement=statements[winner === 2 ? 1 : 0];
 assert.equal((await create(statement!)).created,false);
 const result=invoke(join(directory,'child'),['read','child.outcome']);
 assert.equal(result.status,0,result.stderr);
 assert.equal(JSON.parse(result.stdout).goal.statement,statement);
});

test('CLI help lists every pilot command',()=>temporary(directory=>{
 const help=invoke(directory,['--help']);assert.equal(help.status,0);
 for(const name of ['init','record','runs','replay']) assert.match(help.stdout,new RegExp('mnmx pilot '+name+' '));
}));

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

test('a nondefault config does not suggest commands for the default adapter',()=>temporary(directory=>{
 project(directory);
 const result=invoke(directory,['init','--config','other.mjs']);
 assert.equal(result.status,0,result.stderr);
 assert.equal(JSON.parse(result.stdout).pilot,undefined);
assert.equal(JSON.parse(result.stdout).ownership,undefined);
}));

test('CLI init works without an installed package, never overwrites and absent evidence stays unknown',()=>temporary(directory=>{
 project(directory);
 const initialized=invoke(directory,['init']);assert.equal(initialized.status,0,initialized.stderr);assert.equal(JSON.parse(initialized.stdout).mode,'git-pilot');
 const guidance=JSON.parse(initialized.stdout);
 assert.equal(guidance.next,'mnmx loop');
 assert.deepEqual(guidance.loop,{command:guidance.next,requires:'@mnmx/harness'});
 assert.deepEqual(guidance.pilot,{goal:'demo',read:'mnmx read demo',check:'mnmx check demo',
  history:'Read shows the newest saved decision. Submit tests committed HEAD again. If replayed is true, it returned a prior decision without saving a new one. Check previews committed HEAD without saving a decision.',
  scope:'A saved decision covers the commit it names. It excludes local edits, untracked files and changes inside submodules.',
  inspect:'If pending.tracked is null, the count is unknown. Review staged edits with git diff --cached and unstaged edits with git diff.',
  pending:{tracked:0}});
assert.deepEqual(guidance.ownership,{read:'mnmx read project.queue',note:'A reservation is auditable ownership only; it does not establish execution or approval.'});
 const config=readFileSync(join(directory,'mnmx.config.mjs'),'utf8');assert.equal(invoke(directory,['init']).status,2);assert.equal(readFileSync(join(directory,'mnmx.config.mjs'),'utf8'),config);
 const repeated=invoke(directory,['init','--goals']);assert.equal(repeated.status,0,repeated.stderr);
 assert.deepEqual(JSON.parse(repeated.stdout).pilot,guidance.pilot);
assert.deepEqual(JSON.parse(repeated.stdout).ownership,guidance.ownership);
 const shown=invoke(directory,['project','show']);assert.equal(shown.status,0,shown.stderr);
 assert.deepEqual(JSON.parse(shown.stdout).pilot,guidance.pilot);
 assert.deepEqual(JSON.parse(shown.stdout).loop,guidance.loop);
assert.deepEqual(JSON.parse(shown.stdout).ownership,guidance.ownership);
 assert.equal(readFileSync(join(directory,'mnmx.config.mjs'),'utf8'),config);
 const read=invoke(directory,['read','demo']);assert.equal(read.status,0,read.stderr);assert.equal(JSON.parse(read.stdout).goal.id,'demo');
 const checked=invoke(directory,['check','demo']);assert.equal(checked.status,1,checked.stderr);assert.equal(JSON.parse(checked.stdout).verdict,'unknown');
 const submitted=invoke(directory,['submit','demo']);assert.equal(submitted.status,1,submitted.stderr);assert.equal(JSON.parse(submitted.stdout).kind,'reject');
}));

test('the starter reports the count of pending tracked edits and never names them',()=>temporary(directory=>{
 project(directory);
 assert.equal(invoke(directory,['init']).status,0);
 const tracked=()=>JSON.parse(invoke(directory,['project','show']).stdout).pilot.pending.tracked;
 assert.equal(tracked(),0,'a clean checkout reports no pending edits');
 writeFileSync(join(directory,'tracked.txt'),'one\n');commit(directory);
 writeFileSync(join(directory,'tracked.txt'),'two\n');
 assert.equal(tracked(),1,'an unstaged tracked edit is pending');
 git(directory,'add','tracked.txt');
 assert.equal(tracked(),1,'staging does not hide the pending edit');
 commit(directory);
 assert.equal(tracked(),0,'a committed edit is no longer pending');
 const index=join(directory,'.git','index');
 const before=readFileSync(index);
 utimesSync(join(directory,'tracked.txt'),1000000000,1000000000);
 assert.equal(tracked(),0,'a timestamp change alone is not an edit');
 assert.deepEqual(readFileSync(index),before,'reading guidance leaves the index alone');
 writeFileSync(join(directory,'tracked.txt'),'three\n');
 git(directory,'add','tracked.txt');
 writeFileSync(join(directory,'tracked.txt'),'two\n');
 assert.equal(tracked(),1,'opposite staged and unstaged edits count once');
 git(directory,'restore','--staged','tracked.txt');
 writeFileSync(join(directory,'untracked.txt'),'private\n');
 assert.equal(tracked(),0,'untracked files are outside the count');
 const shown=invoke(directory,['project','show']);
 assert.ok(!shown.stdout.includes('tracked.txt')&&!shown.stdout.includes('untracked.txt'),'the count names no file');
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
 assert.deepEqual(JSON.parse(read.stdout).checkout,{commit:bad,runs:[{run:'local-fail',decision:'reject'}]});
 writeFileSync(setting,'broken');
 git(directory,'checkout','-q','--detach',good);
 const previous=JSON.parse(invoke(directory,['read','demo']).stdout);
 assert.deepEqual(previous.checkout,{commit:good,runs:[{run:'local-pass',decision:'land'}]});
 assert.equal(previous.latest.kind,'reject');
 assert.equal(previous.lastLand.head,good);
 const unrecorded=commit(directory);
 const unmatched=JSON.parse(invoke(directory,['read','demo']).stdout);
 assert.deepEqual(unmatched.checkout,{commit:unrecorded,runs:[]});
 assert.equal(unmatched.latest.kind,'reject');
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
 const before=git(directory,'--git-dir',copy,'show-ref');
 const runs=(sha:string,keys=join(state,'public.json'))=>invoke(directory,['pilot','runs',copy,keys,'demo',sha]);
 assert.deepEqual(JSON.parse(runs(unrecorded).stdout).runs,[]);
 const unrelated=join(directory,'unrelated');
 assert.equal(invoke(directory,['pilot','init',unrelated]).status,0);
 assert.equal(runs(unrecorded,join(unrelated,'public.json')).status,2);
 assert.equal(runs(good.slice(0,8)).status,2);
 assert.equal(git(directory,'--git-dir',copy,'show-ref'),before);
 for(const [sha,verdict] of [[good,'pass'],[bad,'fail']] as const){
   assert.equal(JSON.parse(runs(sha).stdout).runs[0].run,'local-'+verdict);
   const replay=invoke(directory,['pilot','replay',copy,join(state,'public.json'),'demo',sha,'local-'+verdict]);
   assert.equal(replay.status,0,replay.stderr);assert.equal(JSON.parse(replay.stdout).verdict,verdict);
 }
}));

test('a starter retry at one commit says it replayed the decision, and a check previews without saving',()=>temporary(directory=>{
 project(directory);
 assert.equal(invoke(directory,['init']).status,0);
 writeFileSync(join(directory,'package.json'),JSON.stringify({scripts:{test:'node check.cjs'}}));
 writeFileSync(join(directory,'check.cjs'),"require('fs').appendFileSync(process.env.STEPS,process.env.TEST_EXIT);process.exit(Number(process.env.TEST_EXIT));");
 const head=commit(directory);
 const state=join(directory,'.git','mnmx-pilot'),audit=join(state,'audit.git'),steps=join(directory,'steps.txt');
 const run=(outcome:string)=>({...process.env,TEST_EXIT:outcome,STEPS:steps});
 const decisions:string[]=[];
 for(const [outcome,status,kind,replayed] of [['0',0,'land',false],['1',1,'reject',false],['0',0,'land',true]] as const){
   const submitted=invoke(directory,['submit','demo'],run(outcome));
   assert.equal(submitted.status,status,submitted.stderr);
   const decision=JSON.parse(submitted.stdout);
   assert.equal(decision.kind,kind);
   decisions.push(decision.decisionIds.demo);
   assert.equal(decision.replayed,replayed,'the third submit repeats the request id the first one recorded');
 }
 assert.ok(decisions[0]);
 assert.equal(decisions[2],decisions[0]);
 assert.notEqual(decisions[1],decisions[0]);
 assert.equal(readFileSync(steps,'utf8'),'010','the committed test ran on every submit');
 const saved=invoke(directory,['read','demo']);
 assert.equal(saved.status,0,saved.stderr);
 assert.deepEqual(JSON.parse(saved.stdout).checkout.runs.map((r:{run:string})=>r.run),['local-pass','local-fail']);
 assert.equal(JSON.parse(saved.stdout).latest.requestId,head+'/local-fail','the newest saved decision is the rejection, not the retry');
 const refs=git(directory,'--git-dir',audit,'show-ref');
 writeFileSync(join(directory,'check.cjs'),'process.exit(1)');
 const preview=invoke(directory,['check','demo'],run('0'));
 assert.equal(preview.status,0,preview.stderr);
 const fresh=JSON.parse(preview.stdout);
 assert.equal(fresh.verdict,'pass');
 assert.equal(fresh.candidate,head,'the preview measures the committed HEAD');
 assert.equal(git(directory,'--git-dir',audit,'show-ref'),refs,'a preview moves no ref');
 assert.equal(invoke(directory,['read','demo']).stdout,saved.stdout,'a preview records no decision');
 const mirror=join(directory,'reader.git');
 git(directory,'clone','--mirror','--no-local',audit,mirror);
 for(const [id,decision] of [['local-pass','land'],['local-fail','reject']] as const){
   const replay=invoke(directory,['pilot','replay',mirror,join(state,'public.json'),'demo',head,id]);
   assert.equal(replay.status,0,replay.stderr);
   assert.equal(JSON.parse(replay.stdout).decision,decision,'both stored decisions still replay from public keys');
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
  const repeat=invoke(directory,args);
  assert.equal(repeat.status,result.status,repeat.stderr);
  assert.equal(JSON.parse(repeat.stdout).replayed,true,'the repeat says it answered from the recorded decision');
  assert.deepEqual({...JSON.parse(repeat.stdout),replayed:false},{...JSON.parse(result.stdout),replayed:false});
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
   assert.equal(JSON.parse(result.stdout).pilot,undefined);
  assert.equal(JSON.parse(result.stdout).ownership,undefined);
   const shown=invoke(directory,['project','show']);
   assert.equal(shown.status,0,shown.stderr);
   assert.equal(JSON.parse(shown.stdout).pilot,undefined);
  assert.equal(JSON.parse(shown.stdout).ownership,undefined);
 }
 assert.equal(readFileSync(join(directory,'mnmx.config.mjs'),'utf8'),custom);
 assert.equal(readFileSync(join(directory,'goals/goals.json'),'utf8'),JSON.stringify(goals));
 assert.equal(JSON.parse(readFileSync(join(directory,'mnmx/loop.json'),'utf8')).bundle,'../goals');
}));
