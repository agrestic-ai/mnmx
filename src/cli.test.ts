import test from 'node:test';
import assert from 'node:assert/strict';
import {utimesSync,mkdirSync,mkdtempSync,readFileSync,writeFileSync,rmSync,existsSync,symlinkSync,cpSync,chmodSync,renameSync,readdirSync,statSync,lstatSync,readlinkSync,realpathSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,basename,delimiter,dirname} from 'node:path';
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
/** Refs, index and every saved-state file (keys, audit history, child state) of a checkout, for checking that a read changed nothing. */
function checkoutState(checkout: string) {
 const index=join(checkout,'.git','index'),state=join(checkout,'.git','mnmx-pilot');
 const files=existsSync(state)?readdirSync(state,{recursive:true,encoding:'utf8'}).sort().filter(name=>statSync(join(state,name)).isFile()).map(name=>[name,readFileSync(join(state,name),'base64')]):null;
 return {refs:git(checkout,'for-each-ref'),index:existsSync(index)?readFileSync(index,'base64'):null,files};
}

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
 const {created:_,notes:__,...description}=summary;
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
 const help=invoke(directory,['--help']);assert.equal(help.status,0);assert.match(help.stdout,/submit GOAL/);assert.match(help.stdout,/type npx --no-install mnmx in its place/);
 const version=invoke(directory,['--version']);assert.equal(version.status,0);assert.match(version.stdout,/^\d+\.\d+\.\d+/);
 const invalid=invoke(directory,['destroy']);assert.equal(invalid.status,2);assert.match(JSON.parse(invalid.stderr).error,/Usage/);
 assert.equal(invoke(directory,['read','demo','--config']).status,2);
 assert.match(JSON.parse(invoke(directory,['read','demo','--unknown']).stderr).error,/Run npx --no-install mnmx --help to see/);
}));

test('CLI missing-config advice distinguishes the selected file from its dependencies',()=>temporary(directory=>{
 const missing=invoke(directory,['read','demo']);
 assert.equal(missing.status,2);
 const message=JSON.parse(missing.stderr).error;
 assert.match(message,/project directory/);
 assert.match(message,/--config PATH/);
 assert.match(message,/run npx --no-install mnmx init /);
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

function engineOnlyProject(directory: string) {
 project(directory);
 // Prevent Node from picking up a harness from a workspace above the temporary project.
 const harness=join(directory,'node_modules','@mnmx','harness');
 mkdirSync(harness,{recursive:true});
 writeFileSync(join(harness,'package.json'),'{"exports":{}}');
}

test('init suggests the loop when the project can resolve the harness without loading it',()=>temporary(directory=>{
 project(directory);
 const harness=join(directory,'node_modules','@mnmx','harness');
 mkdirSync(harness,{recursive:true});
 writeFileSync(join(harness,'package.json'),'{"type":"module"}');
 writeFileSync(join(harness,'index.js'),'export function projectLoops(){}');
 assert.match(errorText(invoke(directory,['loop'])),/^Run npx --no-install mnmx init --goals from the project root first/);
 writeFileSync(join(harness,'index.js'),"throw Error('init loaded the harness');");
 const result=invoke(directory,['init']);
 assert.equal(result.status,0,result.stderr);
 assert.equal(JSON.parse(result.stdout).next,'npx --no-install mnmx loop');
 const local=invoke(directory,['init','--config','alternate.mjs']);
 assert.equal(local.status,0,local.stderr);
 assert.equal(JSON.parse(local.stdout).next,'npx --no-install mnmx loop');
 writeFileSync(join(harness,'index.js'),'export function projectLoops(){}');
 assert.match(errorText(invoke(directory,['loop','--status','--turns','1'])),/^Use npx --no-install mnmx loop --status on its own/);
 temporary(other=>{
  project(other);
  const elsewhere=invoke(directory,['init','--config',join(other,'mnmx.config.mjs')]);
  assert.equal(elsewhere.status,0,elsewhere.stderr);
  const guidance=JSON.parse(elsewhere.stdout);
  assert.equal(guidance.configPath,join(realpathSync(other),'mnmx','loop.json'));
  assert.equal(guidance.next,'npx --no-install mnmx --help');
  assert.equal(guidance.pilot,undefined);
 });
}));

const terminal=(directory: string,...args: string[])=>spawnSync(process.execPath,['--import','data:text/javascript,process.stdout.isTTY=process.stderr.isTTY=true',cli,...args],{cwd:directory,encoding:'utf8'});

test('in a terminal, init and project create print the notes and the next command, and an error is plain text',()=>temporary(directory=>{
 project(directory);
 const init=terminal(directory,'init');
 assert.equal(init.status,0,init.stderr);
 assert.match(init.stdout,/^Commit these files .+\n\nOptional: The starter check .+\n\nNext: npx --no-install mnmx check demo\n$/);
 const args=['project','create',"it's here",'--outcome','demo','--statement','Users can find indexed content.'];
 const created=terminal(directory,...args);
 assert.equal(created.status,0,created.stderr);
 const paragraphs=created.stdout.trimEnd().split('\n\n'),notes:string[]=JSON.parse(invoke(directory,args).stdout).notes;
 assert.deepEqual(paragraphs,[...notes,"Next: cd 'it'\\''s here' && npx --no-install mnmx loop"]);
 assert.ok(notes.includes("The reviewer sees only the files in it's here, so put what it must know there."));
 assert.equal(JSON.parse(terminal(directory,'--json',...args).stdout.trimEnd().split('\n').at(-1)!).type,'result');

 const mistake=['read','demo','--config','no "such"\u001b[2J.mjs'];
 assert.equal(terminal(directory,...mistake).stderr,'Error: Cannot find the config "no "such" [2J.mjs". Check the path passed to --config.\n');
 assert.equal(JSON.parse(invoke(directory,mistake).stderr).error,'Cannot find the config "no "such"\u001b[2J.mjs". Check the path passed to --config.');
}));

test('a missing goals file and damaged loop settings say what to do',()=>temporary(directory=>{
 project(directory);
 assert.equal(invoke(directory,['init']).status,0);
 const error=()=>JSON.parse(invoke(directory,['project','show']).stderr).error;
 const goals=join(directory,'mnmx','goals.json');
 renameSync(goals,join(directory,'mnmx','goal.json'));
 assert.match(error(),/^Cannot find .*goals\.json\. Found goal\.json there\. Rename it to goals\.json if it holds your goals\. The "bundle" setting/);
 renameSync(join(directory,'mnmx','goal.json'),join(directory,'mnmx','aims.json'));
 assert.match(error(),/Found aims\.json there/);
 writeFileSync(join(directory,'mnmx','aims.json'),'{}');
 assert.doesNotMatch(error(),/Found/);
 writeFileSync(join(directory,'mnmx','loop.json'),JSON.stringify({version:1,bundle:'aims.json'}));
 assert.match(error(),/^Cannot find .*aims\.json\/goals\.json\. The "bundle" setting/);
 writeFileSync(join(directory,'mnmx','loop.json'),'{');
 assert.match(error(),/If you have none, run npx --no-install mnmx init --goals in the project folder\.$/);
}));

test('init and project create name the project files that are not committed yet',()=>temporary(directory=>{
 project(directory);
 const notes=(result: ReturnType<typeof invoke>)=>{assert.equal(result.status,0,result.stderr);return (JSON.parse(result.stdout).notes??[]).join('\n') as string;};
 assert.match(notes(invoke(directory,['init'])),/Commit these files before you run the loop: mnmx\.config\.mjs, mnmx\/loop\.json, mnmx\/goals\.json\. Otherwise Git refuses to merge/);
 symlinkSync(directory,join(directory,'.git','link'));
 assert.match(notes(invoke(directory,['init','--config',join(directory,'.git','link','linked.mjs')])),/run the loop: linked\.mjs, mnmx\.config\.mjs, mnmx\/loop\.json/);
 rmSync(join(directory,'linked.mjs'));
 const create=['project','create','visit us','--outcome','visit.page','--statement','Visitors find the shop.'];
 const files=['visit us/mnmx.config.mjs','visit us/mnmx/loop.json','visit us/mnmx/goals.json'];
 const first=notes(invoke(directory,create));
 for(const file of ['mnmx.config.mjs','mnmx/loop.json','mnmx/goals.json',...files]) assert.ok(first.includes(file),file);
 assert.match(first,/Then run the loop from visit us: npx --no-install mnmx loop$/);
 git(directory,'add','mnmx','mnmx.config.mjs');git(directory,'-c','user.name=T','-c','user.email=t@example.invalid','commit','-qm','root');
 const second=notes(invoke(directory,create));
 assert.ok(second.includes('before you run the loop: '+files.join(', ')+'. '),second);
 commit(directory);
 assert.doesNotMatch(notes(invoke(directory,create)),/Commit these files/);
 assert.doesNotMatch(notes(invoke(directory,['init','--goals'])),/Commit these files/);
 writeFileSync(join(directory,'mnmx/loop.json'),readFileSync(join(directory,'mnmx/loop.json'),'utf8')+'\n');
 assert.match(notes(invoke(directory,['init','--goals'])),/run the loop: mnmx\/loop\.json\. /);
}));

test('a subproject starts with the agent settings of its parent and says which agents and check it uses',()=>temporary(directory=>{
 project(directory);
 assert.equal(invoke(directory,['init']).status,0);
 const create=(path:string)=>{
  const result=invoke(directory,['project','create',path,'--outcome',path+'.outcome','--statement','It works.']);
  assert.equal(result.status,0,result.stderr);
  return {...JSON.parse(result.stdout),config:JSON.parse(readFileSync(join(directory,path,'mnmx/loop.json'),'utf8'))};
 };
 // A parent without agents, as every subproject had in v0.2.1.
 const plain=create('plain');
 assert.deepEqual(plain.agentSettings,{agents:{reviewer:{type:'codex'},builder:{type:'codex'}}});
 assert.match(plain.notes[0],/^In plain, the loop uses Codex to review and Codex to build\..*To use Claude Code, set "agents"/);
 assert.doesNotMatch(plain.notes[1],/parent's check/);
 const path=join(directory,'mnmx/loop.json'), settings={agents:{reviewer:{type:'claude'},builder:{type:'claude',model:'m'}},limits:{sessions:6},maxRepairs:1,agentTimeoutMs:60000};
 writeFileSync(path,JSON.stringify({...JSON.parse(readFileSync(path,'utf8')),...settings,loopCheck:['make','check']}));
 const child=create('child');
 for(const [name,value] of Object.entries(settings)) assert.deepEqual(child.config[name],value,name);
 assert.equal(child.config.loopCheck,undefined);
 assert.deepEqual(child.agentSettings,settings);
 assert.match(child.notes[0],/^In child, the loop uses Claude Code to review and Claude Code to build\. This is set in child\/mnmx\/loop\.json\./);
 assert.doesNotMatch(child.notes[0],/relative path/);
 assert.match(child.notes[1],/no check that it can run in child\..*The parent's check \(make check\) was not copied/);
 mkdirSync(join(directory,'tested'));writeFileSync(join(directory,'tested/package.json'),'{"scripts":{"test":"true"}}');
 assert.match(create('tested').notes[1],/^After each change, the loop runs npm test in tested\. The parent's check \(make check\) was not copied/);
 // Commands run in the subproject's folder, and a check written as text does not stop the command.
 const command={type:'command',command:['node','agent.mjs','{request}']};
 const parent=(value:object)=>writeFileSync(path,JSON.stringify({...JSON.parse(readFileSync(path,'utf8')),limits:undefined,...value}));
 for(const [name,value] of Object.entries({reviews:{agents:{reviewer:command}},builds:{agents:{builder:command}},reserves:{agents:undefined,limits:{reserve:['node','reserve.mjs']}}})){
  parent(value);
  assert.match(create(name).notes[0],new RegExp(`The commands in these settings run in ${name}\\. If one contains a relative path`),name);
 }
 parent({loopCheck:'npm test'});
 const text=create('text');
 assert.equal(text.created,true);assert.match(text.notes[1],/The parent's check \(npm test\) was not copied/);
 writeFileSync(join(directory,'text/mnmx/loop.json'),JSON.stringify({...text.config,loopCheck:'npm test'}));
 assert.match(create('text').notes[1],/no check that it can run in text\. To add one, set "loopCheck" in text\/mnmx\/loop\.json to a list/);
 // The earlier subproject keeps its own settings, and project show reports them.
 assert.deepEqual(JSON.parse(invoke(join(directory,'plain'),['project','show']).stdout).agentSettings,plain.agentSettings);
}));

test('init and check say why the starter check has no result',()=>temporary(directory=>{
 project(directory);
 const noTest=/runs npm test on the last commit, and this project has no npm test script there\. Add one to package\.json/;
 const init=JSON.parse(invoke(directory,['init']).stdout);
 assert.match(init.notes.at(-1),/^Optional: The starter check /);assert.match(init.notes.at(-1),noTest);assert.match(init.notes.at(-1),/set "loopCheck" in mnmx\/loop\.json/);
 const answer=(command:string)=>{const result=invoke(directory,[command,'demo']);return {...JSON.parse(result.stdout||'{}'),status:result.status};};
 for(const command of ['check','submit']){const result=answer(command);assert.equal(result.status,1);assert.match(result.reason,noTest);}
 writeFileSync(join(directory,'package.json'),'{"scripts":{"test":"node -e 0"}}');
 const waiting=/the test script in package\.json is not in that commit\. Commit package\.json\.$/;
 assert.match(answer('check').reason,waiting);
 assert.match(JSON.parse(invoke(directory,['init','--goals']).stdout).notes.at(-1),/^Optional: .*not in that commit\. Commit package\.json\./);
 const manifest=(value:object)=>{writeFileSync(join(directory,'package.json'),JSON.stringify(value));commit(directory);};
 manifest({scripts:{test:'node -e 0'},dependencies:{missing:'1'}});
 assert.match(answer('check').reason,/no package-lock\.json\. Run npm install and commit package-lock\.json/);
 assert.match(JSON.parse(invoke(directory,['init','--goals']).stdout).notes.at(-1),/^Optional: .*no package-lock\.json/);
 writeFileSync(join(directory,'package-lock.json'),'{');manifest({scripts:{test:'node -e 0'}});
 const install=answer('check');
 assert.equal(install.verdict,'unknown');assert.match(install.reason,/npm ci or npm test did not finish/);
 rmSync(join(directory,'package-lock.json'));manifest({scripts:{test:'node -e 0'}});
 const passed=answer('check');
 assert.equal(passed.verdict,'pass');assert.equal(passed.reason,undefined);
 assert.equal(JSON.parse(invoke(directory,['init','--goals']).stdout).notes,undefined);
 manifest({scripts:{test:'node -e "process.exit(1)"'}});
 const failed=answer('check');
 assert.equal(failed.verdict,'fail');assert.equal(failed.reason,undefined);
}));

test('a finished item is listed as finished, with the way to add the next one',async()=>{
 const directory=mkdtempSync(join(tmpdir(),'mnmx-cli-'));
 try{
  project(directory);
  assert.equal(invoke(directory,['init']).status,0);
  assert.equal(invoke(directory,['project','create','visit','--outcome','visit.page','--statement','Visitors find the shop.']).status,0);
  const head=commit(directory), child=join(realpathSync(directory),'visit');
  const queue=()=>JSON.parse(invoke(child,['project','show']).stdout).queue;
  assert.deepEqual([queue().eligible,queue().finished,queue().addWork],[['visit.page'],[],undefined]);
  const {projectQueue}=await import('./project.ts');
  const writer=projectQueue(child), claim=await writer.engine.claimNext(writer.queue('project.queue')) as {scope:string;token:string};
  assert.deepEqual(queue().eligible,['visit.page'],'a claimed item is not finished');
  const report=join(directory,'report.json');
  writeFileSync(report,JSON.stringify({candidate:head,status:'implemented',item:{id:'visit.page'}}));
  assert.equal((await writer.finish(claim.scope,claim.token,{report,status:'implemented',revision:head})).kind,'land');
  const done=queue();
  assert.deepEqual([done.eligible,done.finished],[[],['visit.page']]);
  assert.deepEqual(JSON.parse(invoke(child,['init','--goals']).stdout).eligible,[]);
  // The printed example works as it is.
  const example=/"items": (\[.*\]), and commit the file/.exec(done.addWork)![1]!;
  const path=join(child,'mnmx/loop.json');
  writeFileSync(path,JSON.stringify({...JSON.parse(readFileSync(path,'utf8')),items:JSON.parse(example)}));
  assert.deepEqual(queue().eligible,['visit.page-2']);
  assert.equal(JSON.parse(invoke(child,['claim-next','project.queue']).stdout).item.id,'visit.page-2');
  // In a project with several goals, the example alone would leave out the others.
  const root=projectQueue(directory), first=await root.engine.claimNext(root.queue('project.queue')) as {scope:string;token:string;item:{id:string}};
  writeFileSync(report,JSON.stringify({candidate:head,status:'implemented',item:{id:first.item.id}}));
  assert.equal((await root.finish(first.scope,first.token,{report,status:'implemented',revision:head})).kind,'land');
  assert.match(JSON.parse(invoke(directory,['project','show']).stdout).queue.addWork,/Only the items listed there will run, so also list the other goals/);
  assert.doesNotMatch(done.addWork,/Only the items listed/);
  // A history that cannot be read does not stop project show, which says so.
  rmSync(join(writer.state,'public.json'));
  const damaged=JSON.parse(invoke(child,['project','show']).stdout);
  assert.match(damaged.warning,/^Finished items may still be listed as eligible, because the saved history could not be read\. .*public\.json is missing/);
 }finally{rmSync(directory,{recursive:true,force:true});}
});

test('init says that the loop reads mnmx/loop.json and names the settings to copy from mnmx-harness.json',()=>temporary(directory=>{
 project(directory);
 const old=join(directory,'mnmx-harness.json'), agents={reviewer:{type:'claude'},builder:{type:'claude'}};
 writeFileSync(old,JSON.stringify({version:1,source:'.',bundle:'plans',agents,maxRepairs:1,note:'mine',_agents:'x'}));
 const note=()=>(JSON.parse(invoke(directory,['init','--goals']).stdout).notes as string[]).find(text=>text.includes('mnmx-harness.json'));
 assert.equal(note(),'The loop now reads mnmx/loop.json and no longer reads mnmx-harness.json. To keep these settings, copy them into mnmx/loop.json: "agents", "maxRepairs", "bundle" as "../plans".');
 const path=join(directory,'mnmx/loop.json'), config=JSON.parse(readFileSync(path,'utf8'));
 assert.equal(config.agents,undefined,'nothing is copied silently');
 mkdirSync(join(directory,'plans'));renameSync(join(directory,'mnmx/goals.json'),join(directory,'plans/goals.json'));
 writeFileSync(path,JSON.stringify({...config,agents,maxRepairs:1,bundle:'../plans'}));
 assert.match(note()!,/No settings need to be copied\.$/);
 writeFileSync(old,'{');
 assert.match(note()!,/not valid JSON/);
 writeFileSync(old,JSON.stringify({version:1,checks:{root:'checks'}}));
 assert.equal(note(),undefined,'a file for mnmx-harness run is still read');
 writeFileSync(old,JSON.stringify({version:1,checks:{root:'checks'},reviewerProbes:{},agents:{builder:{type:'pi'}},loopCheck:['make'],maxRepairs:1}));
 assert.equal(note(),'The loop now reads mnmx/loop.json. mnmx-harness run still reads mnmx-harness.json. To keep these settings, copy them into mnmx/loop.json: "agents", "loopCheck".');
 const goals=join(directory,'plans/goals.json'), mine={id:'my.goal',statement:'It works.',owner:'role:maintainer',state:'active',acceptance:{},requires:[],critique:'Does it?',nextReview:{on:'next review'}};
 writeFileSync(old,JSON.stringify({version:1,goals:[mine]}));
 assert.equal(note(),'The loop now reads mnmx/loop.json and no longer reads mnmx-harness.json. The loop does not use the goals in mnmx-harness.json. To keep these goals, copy them into plans/goals.json: my.goal.');
 writeFileSync(goals,JSON.stringify([mine]));
 assert.match(note()!,/No settings need to be copied\.$/);
 writeFileSync(old,JSON.stringify({version:1,goals:[{...mine,statement:'It works offline.'}]}));
 assert.match(note()!,/copy them into plans\/goals\.json: my\.goal\.$/,'the same ID with other words is a different goal');
}));

test('a nondefault config does not suggest commands for the default adapter',()=>temporary(directory=>{
 engineOnlyProject(directory);
 const result=invoke(directory,['init','--config','other.mjs']);
 assert.equal(result.status,0,result.stderr);
 assert.equal(JSON.parse(result.stdout).next,'npx --no-install mnmx --help');
 assert.equal(JSON.parse(result.stdout).pilot,undefined);
assert.equal(JSON.parse(result.stdout).ownership,undefined);
}));

test('CLI init works without an installed package, never overwrites and absent evidence stays unknown',()=>temporary(directory=>{
 engineOnlyProject(directory);
 const initialized=invoke(directory,['init']);assert.equal(initialized.status,0,initialized.stderr);assert.equal(JSON.parse(initialized.stdout).mode,'git-pilot');
 const guidance=JSON.parse(initialized.stdout);
 assert.equal(guidance.next,'npx --no-install mnmx check demo');
 assert.deepEqual(guidance.loop,{command:'npx --no-install mnmx loop',requires:'@mnmx/harness'});
 assert.deepEqual(guidance.pilot,{goal:'demo',read:'npx --no-install mnmx read demo',check:'npx --no-install mnmx check demo',
  history:'Read shows the newest saved decision. Submit tests committed HEAD again. If replayed is true, it returned a prior decision without saving a new one. Check previews committed HEAD without saving a decision.',
  scope:'A saved decision covers the commit it names. It excludes local edits, untracked files and changes inside submodules.',
  inspect:'If pending.tracked is null, the count is unknown. Review staged edits with git diff --cached and unstaged edits with git diff.',
  pending:{tracked:0}});
assert.deepEqual(guidance.ownership,{read:'npx --no-install mnmx read project.queue',note:'A reservation is auditable ownership only; it does not establish execution or approval.'});
 const config=readFileSync(join(directory,'mnmx.config.mjs'),'utf8');assert.equal(invoke(directory,['init']).status,2);assert.equal(readFileSync(join(directory,'mnmx.config.mjs'),'utf8'),config);
 const repeated=invoke(directory,['init','--goals']);assert.equal(repeated.status,0,repeated.stderr);
 assert.equal(JSON.parse(repeated.stdout).next,guidance.next);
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
 check(invoke(directory,['init']),/rerun npx --no-install mnmx init\.$/);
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

test('starter does not let Git work in the background in the temporary checkout',()=>temporary(directory=>{
 git(directory,'init','-q');
 writeFileSync(join(directory,'package.json'),JSON.stringify({scripts:{test:'node -e "process.exit(0)"'}}));
 commit(directory);
 assert.equal(invoke(directory,['init']).status,0);
 const trace=join(directory,'trace');
 const check=invoke(directory,['check','demo'],{...process.env,GIT_TRACE:trace});
 assert.equal(check.status,0,check.stderr);
 // The saved history is fetched first and may be tidied. The checkout is fetched next.
 const [,checkout]=readFileSync(trace,'utf8').split('built-in: git fetch --no-tags -- ');
 assert.ok(checkout);
 assert.doesNotMatch(checkout,/run_command: git maintenance run/);
}));

test('starter ignores a stale test tool on the path inherited from npx',()=>temporary(directory=>{
 git(directory,'init','-q');
 writeFileSync(join(directory,'package.json'),JSON.stringify({scripts:{test:'mnmx-fixture-check'}}));
 commit(directory);
 assert.equal(invoke(directory,['init']).status,0);
 const bin=join(directory,'node_modules','.bin');
 mkdirSync(bin,{recursive:true});
 writeFileSync(join(bin,'mnmx-fixture-check'),'#!/bin/sh\nexit 0\n',{mode:0o755});
 const alias=join(directory,'test-tools');
 symlinkSync(bin,alias,'dir');
 const env={...process.env,PATH:[bin,alias,process.env.PATH].join(delimiter)};
 assert.equal(spawnSync('mnmx-fixture-check',[],{cwd:directory,env}).status,0);
 const check=invoke(directory,['check','demo'],env);
 assert.equal(check.status,1,check.stderr);
 assert.equal(JSON.parse(check.stdout).verdict,'fail');
 temporary(caller=>{
  const remote=invoke(caller,['check','demo','--config',join(directory,'mnmx.config.mjs')],env);
  assert.equal(remote.status,1,remote.stderr);
  assert.equal(JSON.parse(remote.stdout).verdict,'fail');
 });
}));

test('starter ignores a test tool from another project on the path and a package from NODE_PATH',()=>temporary(directory=>{
 git(directory,'init','-q');
 writeFileSync(join(directory,'package.json'),JSON.stringify({scripts:{test:"mnmx-other-check && node -e \"require('mnmx-other-package')\""}}));
 commit(directory);
 assert.equal(invoke(directory,['init']).status,0);
 temporary(other=>{
  const bin=join(other,'node_modules','.bin'),packages=join(other,'packages');
  mkdirSync(bin,{recursive:true});
  mkdirSync(join(packages,'mnmx-other-package'),{recursive:true});
  writeFileSync(join(bin,'mnmx-other-check'),'#!/bin/sh\nexit 0\n',{mode:0o755});
  writeFileSync(join(packages,'mnmx-other-package','index.js'),'module.exports=1');
  const withTool={...process.env,PATH:[bin,process.env.PATH].join(delimiter)};
  const tool=invoke(directory,['check','demo'],withTool);
  assert.equal(tool.status,1,tool.stderr);
  assert.equal(JSON.parse(tool.stdout).verdict,'fail');
  writeFileSync(join(directory,'package.json'),JSON.stringify({scripts:{test:"node -e \"require('mnmx-other-package')\""}}));
  commit(directory);
  const withPackage=invoke(directory,['check','demo'],{...process.env,NODE_PATH:packages});
  assert.equal(withPackage.status,1,withPackage.stderr);
  assert.equal(JSON.parse(withPackage.stdout).verdict,'fail');
 });
}));

test('starter still passes a good commit when another project tool folder and NODE_PATH are set',()=>temporary(directory=>{
 git(directory,'init','-q');
 writeFileSync(join(directory,'package.json'),JSON.stringify({scripts:{test:'node -e "process.exit(0)"'}}));
 commit(directory);
 assert.equal(invoke(directory,['init']).status,0);
 temporary(other=>{
  const bin=join(other,'node_modules','.bin');
  mkdirSync(bin,{recursive:true});
  const pass=invoke(directory,['check','demo'],{...process.env,PATH:[bin,process.env.PATH].join(delimiter),NODE_PATH:other});
  assert.equal(pass.status,0,pass.stderr);
  assert.equal(JSON.parse(pass.stdout).verdict,'pass');
 });
}));

test('starter names the removed tool folders and stays unknown when npm cannot be started',{skip:process.platform==='win32'},()=>temporary(directory=>{
 git(directory,'init','-q');
 writeFileSync(join(directory,'package.json'),JSON.stringify({scripts:{test:'node -e "process.exit(0)"'}}));
 commit(directory);
 assert.equal(invoke(directory,['init']).status,0);
 const gitPath=(process.env.PATH??'').split(delimiter).map(dir=>join(dir,'git')).find(path=>existsSync(path));
 assert.ok(gitPath,'git is on the path');
 temporary(other=>{
  const bin=join(other,'node_modules','.bin'),tools=join(other,'tools');
  mkdirSync(bin,{recursive:true});
  mkdirSync(tools);
  writeFileSync(join(bin,'npm'),'#!/bin/sh\nexit 0\n',{mode:0o755});
  writeFileSync(join(tools,'git'),`#!/bin/sh\nexec '${gitPath}' "$@"\n`,{mode:0o755});
  const check=invoke(directory,['check','demo'],{...process.env,PATH:[bin,tools].join(delimiter)});
  assert.equal(check.status,1,check.stderr);
  assert.equal(JSON.parse(check.stdout).verdict,'unknown');
  assert.match(check.stderr,/npm could not be started/);
  assert.ok(check.stderr.includes(`removed from PATH (${bin})`),check.stderr);
 });
}));

test('starter names the tool folder it found above the temporary checkout',()=>temporary(directory=>{
 git(directory,'init','-q');
 writeFileSync(join(directory,'package.json'),JSON.stringify({scripts:{test:'node -e "process.exit(0)"'}}));
 commit(directory);
 assert.equal(invoke(directory,['init']).status,0);
 temporary(other=>{
  const bin=join(other,'node_modules','.bin'),temp=join(other,'scratch');
  mkdirSync(bin,{recursive:true});
  mkdirSync(temp);
  const blocked=invoke(directory,['check','demo'],{...process.env,TMPDIR:temp,TEMP:temp});
  assert.equal(blocked.status,2,blocked.stderr);
  assert.ok(JSON.parse(blocked.stderr).error.includes(`(found ${realpathSync(bin)})`),blocked.stderr);
 });
}));

// Runs `check demo` with PATH holding only the given folders and wrappers for git and npm, so the Node on PATH is known.
function checkWithPath(directory: string,folders: string[],tools: string){
 const find=(name:string)=>(process.env.PATH??'').split(delimiter).map(dir=>join(dir,name)).find(path=>existsSync(path))!;
 for(const name of ['git','npm','sh'])writeFileSync(join(tools,name),`#!/bin/sh\nexec '${name==='sh'?'/bin/sh':find(name)}' "$@"\n`,{mode:0o755});
 return invoke(directory,['check','demo'],{...process.env,PATH:[...folders,tools].join(delimiter)});
}
// Stands in for Node: it answers the question for its program with its own path and records every other start.
const recordingNode=(marker:string)=>`#!/bin/sh\n[ "$1" = -p ] && { echo "mnmx-node=$0=mnmx-node"; exit 0; }\necho used >> '${marker}'\nexit 0\n`;

test('starter uses a Node in another project tool folder, and never the undeclared one in its own',{skip:process.platform==='win32'},()=>temporary(directory=>{
 git(directory,'init','-q');
 writeFileSync(join(directory,'package.json'),JSON.stringify({scripts:{test:'node -e "process.exit(0)"'}}));
 commit(directory);
 assert.equal(invoke(directory,['init']).status,0);
 temporary(other=>{
  const foreign=join(other,'node_modules','.bin'),own=join(directory,'node_modules','.bin'),tools=join(other,'tools');
  const foreignMarker=join(other,'foreign-used'),ownMarker=join(other,'own-used');
  for(const dir of [foreign,own,tools])mkdirSync(dir,{recursive:true});
  writeFileSync(join(foreign,'node'),recordingNode(foreignMarker),{mode:0o755});
  writeFileSync(join(own,'node'),recordingNode(ownMarker),{mode:0o755});
  const check=checkWithPath(directory,[foreign,own],tools);
  assert.equal(check.status,0,check.stderr);
  assert.equal(JSON.parse(check.stdout).verdict,'pass');
  assert.equal(existsSync(foreignMarker),true);
  assert.equal(existsSync(ownMarker),false);
  // A Node found only in the project's own folder is not put back, because the commit does not declare it.
  rmSync(foreign,{recursive:true});
  const ownOnly=checkWithPath(directory,[own],tools);
  assert.notEqual(JSON.parse(ownOnly.stdout).verdict,'pass');
  assert.equal(existsSync(ownMarker),false);
 });
}));

test('starter stops when a parent of the temporary folder has packages, even without a tool folder',()=>temporary(directory=>{
 git(directory,'init','-q');
 writeFileSync(join(directory,'package.json'),JSON.stringify({scripts:{test:'node -e "process.exit(0)"'}}));
 commit(directory);
 assert.equal(invoke(directory,['init']).status,0);
 temporary(other=>{
  const packages=join(other,'node_modules'),temp=join(other,'scratch');
  mkdirSync(join(packages,'mnmx-other-package'),{recursive:true});
  mkdirSync(temp);
  const blocked=invoke(directory,['check','demo'],{...process.env,TMPDIR:temp,TEMP:temp});
  assert.equal(blocked.status,2,blocked.stderr);
  const message=JSON.parse(blocked.stderr).error;
  assert.ok(message.includes(`(found ${realpathSync(packages)})`),message);
  assert.match(message,/tools or packages/);
  assert.deepEqual(readdirSync(temp).filter(name=>name.startsWith('mnmx-')),[]);
 });
}));

test('starter says which folders it removed from the path when the test fails, and keeps the verdict',()=>temporary(directory=>{
 git(directory,'init','-q');
 writeFileSync(join(directory,'package.json'),JSON.stringify({scripts:{test:'node -e "process.exit(1)"'}}));
 commit(directory);
 assert.equal(invoke(directory,['init']).status,0);
 const lines=(text:string)=>text.split('\n').filter(line=>/removed from PATH/.test(line));
 // npm test puts tool folders on PATH. Start without them, so the first run has nothing to remove.
 const clean=(process.env.PATH??'').split(delimiter).filter(dir=>!/(^|[\\/])node_modules[\\/]\.bin[\\/]*$/.test(dir)).join(delimiter);
 temporary(other=>{
  const bin=join(other,'node_modules','.bin');
  mkdirSync(bin,{recursive:true});
  const plain=invoke(directory,['check','demo'],{...process.env,PATH:clean});
  assert.equal(JSON.parse(plain.stdout).verdict,'fail');
  assert.deepEqual(lines(plain.stderr),[]);
  const check=invoke(directory,['check','demo'],{...process.env,PATH:[bin,clean].join(delimiter)});
  assert.equal(check.status,1,check.stderr);
  assert.equal(JSON.parse(check.stdout).verdict,'fail');
  assert.equal(lines(check.stderr).length,1,check.stderr);
  assert.ok(lines(check.stderr)[0]!.includes(bin));
  assert.match(lines(check.stderr)[0]!,/devDependencies/);
 });
}));

test('starter drops the project tool folder when node_modules links to a folder with another name',{skip:process.platform==='win32'},()=>temporary(directory=>{
 git(directory,'init','-q');
 writeFileSync(join(directory,'.gitignore'),'node_modules\n');
 writeFileSync(join(directory,'package.json'),JSON.stringify({scripts:{test:'mnmx-shared-check'}}));
 commit(directory);
 temporary(shared=>{
  const bin=join(shared,'packages','.bin');
  mkdirSync(bin,{recursive:true});
  writeFileSync(join(bin,'mnmx-shared-check'),'#!/bin/sh\nexit 0\n',{mode:0o755});
  symlinkSync(join(shared,'packages'),join(directory,'node_modules'));
  assert.equal(invoke(directory,['init']).status,0);
  const check=invoke(directory,['check','demo'],{...process.env,PATH:[realpathSync(bin),process.env.PATH].join(delimiter)});
  assert.equal(JSON.parse(check.stdout).verdict,'fail',check.stderr);
 });
}));

test('starter keeps a NODE_PATH entry inside the project and names one outside it',()=>temporary(directory=>{
 git(directory,'init','-q');
 mkdirSync(join(directory,'src'));
 writeFileSync(join(directory,'src','mnmx-local.js'),'module.exports=1');
 writeFileSync(join(directory,'package.json'),JSON.stringify({scripts:{test:'node -e "require(\'mnmx-local\')"'}}));
 commit(directory);
 assert.equal(invoke(directory,['init']).status,0);
 const inside=invoke(directory,['check','demo'],{...process.env,NODE_PATH:'src'});
 assert.equal(JSON.parse(inside.stdout).verdict,'pass',inside.stderr);
 for(const outside of [join(directory,'src'),join('..',basename(directory),'src')]){
  const check=invoke(directory,['check','demo'],{...process.env,NODE_PATH:outside});
  assert.equal(JSON.parse(check.stdout).verdict,'fail',check.stderr);
  assert.ok(check.stderr.includes(`NODE_PATH (${outside})`),check.stderr);
 }
}));

test('starter does not use a Node from a tool folder that comes after another Node on the path',{skip:process.platform==='win32'},()=>temporary(directory=>{
 git(directory,'init','-q');
 writeFileSync(join(directory,'package.json'),JSON.stringify({scripts:{test:'node -e "process.exit(0)"'}}));
 commit(directory);
 assert.equal(invoke(directory,['init']).status,0);
 temporary(other=>{
  const foreign=join(other,'node_modules','.bin'),system=join(other,'system'),tools=join(other,'tools'),marker=join(other,'system-used');
  for(const dir of [foreign,system,tools])mkdirSync(dir,{recursive:true});
  writeFileSync(join(foreign,'node'),recordingNode(join(other,'foreign-used')),{mode:0o755});
  writeFileSync(join(system,'node'),recordingNode(marker),{mode:0o755});
  const used=(folders:string[])=>{rmSync(marker,{force:true});checkWithPath(directory,folders,tools);return existsSync(marker);};
  assert.equal(used([system,foreign]),true,'the first Node on the path runs the test');
  assert.equal(existsSync(join(other,'foreign-used')),false);
  assert.equal(used([foreign,system]),false,'a script in a tool folder can be the Node');
  assert.equal(existsSync(join(other,'foreign-used')),true);
 });
}));

test('starter tests with the Node that the shell would run, wherever its tool folder is on the path',{skip:process.platform==='win32'},()=>temporary(directory=>{
 git(directory,'init','-q');
 writeFileSync(join(directory,'package.json'),JSON.stringify({scripts:{test:'node -e "process.exit(0)"'}}));
 commit(directory);
 assert.equal(invoke(directory,['init']).status,0);
 temporary(other=>{
  const at=(name:string)=>{const dir=join(other,name);mkdirSync(dir,{recursive:true});return dir;};
  const log=join(other,'used'),tools=at('tools'),system=at('system'),chosen=at('chosen/node_modules/.bin'),real=at('chosen/node_modules/node/bin'),own=join(directory,'node_modules','.bin');
  const record=(name:string)=>`#!/bin/sh\n[ "$1" = -p ] && { echo "mnmx-node=$0=mnmx-node"; exit 0; }\necho ${name} >> '${log}'\nexit 0\n`;
  writeFileSync(join(real,'node'),record('chosen'),{mode:0o755});
  symlinkSync(join(real,'node'),join(chosen,'node'));
  writeFileSync(join(system,'node'),record('system'),{mode:0o755});
  mkdirSync(own,{recursive:true});
  writeFileSync(join(own,'node'),record('own'),{mode:0o755});
  const folder=at('folder'),plain=at('plain'),wrapper=at('wrapper');
  mkdirSync(join(folder,'node'));
  writeFileSync(join(plain,'node'),'not a program',{mode:0o644});
  // Runs the next Node on PATH, as version managers and wrapper scripts can do.
  writeFileSync(join(wrapper,'node'),`#!/bin/sh\nIFS=:\nfor dir in $PATH; do [ "$dir" != '${wrapper}' ] && [ -f "$dir/node" ] && [ -x "$dir/node" ] && exec "$dir/node" "$@"; done\nexit 1\n`,{mode:0o755});
  const used=(folders:string[])=>{rmSync(log,{force:true});checkWithPath(directory,folders,tools);return [...new Set(existsSync(log)?readFileSync(log,'utf8').trim().split('\n'):[])];};
  assert.deepEqual(used([chosen,system]),['chosen']);
  assert.deepEqual(used([system,chosen]),['system']);
  assert.deepEqual(used([folder,chosen,system]),['chosen'],'a folder named node cannot run');
  assert.deepEqual(used([plain,chosen,system]),['chosen'],'a file that is not executable cannot run');
  assert.deepEqual(used([wrapper,chosen,system]),['chosen']);
  assert.deepEqual(used([own,chosen,system]),['chosen'],'the own Node is left out');
  assert.deepEqual(used([own,system,chosen]),['system']);
 });
}));

test('starter runs every form of a chosen Node, without the tools beside it',{skip:process.platform==='win32'},()=>temporary(directory=>{
 git(directory,'init','-q');
 writeFileSync(join(directory,'.gitignore'),'node_modules\n');
 writeFileSync(join(directory,'package.json'),JSON.stringify({scripts:{test:'node -e "process.exit(0)"'}}));
 commit(directory);
 assert.equal(invoke(directory,['init']).status,0);
 temporary(other=>{
  const at=(name:string)=>{const dir=join(other,name);mkdirSync(dir,{recursive:true});return dir;};
  const log=join(other,'used'),tools=at('tools'),system=at('system'),real=at("it's $HOME/bin");
  const record=(name:string)=>`#!/bin/sh\n[ "$1" = -p ] && { echo "mnmx-node=$0=mnmx-node"; exit 0; }\necho ${name} >> '${log}'\nexit 0\n`;
  writeFileSync(join(system,'node'),record('system'),{mode:0o755});
  writeFileSync(join(real,'node'),record('beside'),{mode:0o755});
  writeFileSync(join(real,'node24'),record('chosen'),{mode:0o755});
  writeFileSync(join(real,'mnmx-beside-tool'),'#!/bin/sh\nexit 0\n',{mode:0o755});
  const used=(folder:string)=>{rmSync(log,{force:true});checkWithPath(directory,[folder,system],tools);return [...new Set(readFileSync(log,'utf8').trim().split('\n'))];};
  const versioned=at('versioned/node_modules/.bin');
  symlinkSync(join(real,'node24'),join(versioned,'node'));
  assert.deepEqual(used(versioned),['chosen'],'a link to a file with another name');
  const copied=at("copied o'n $HOME/node_modules/.bin");
  cpSync(join(real,'node24'),join(copied,'node'));
  assert.deepEqual(used(copied),['chosen'],'a real file, in a folder with a quote and a variable in its name');
  const cache=join(directory,'node_modules','.cache','_npx','node_modules','.bin');
  mkdirSync(cache,{recursive:true});
  symlinkSync(join(real,'node24'),join(cache,'node'));
  assert.deepEqual(used(cache),['chosen'],'an npx cache inside the project');
  // The project's own .bin can link to the same Node outside the project. Another folder's link to it still counts.
  const shared=join(directory,'node_modules','.bin');
  mkdirSync(shared,{recursive:true});
  symlinkSync(join(real,'node24'),join(shared,'node'));
  assert.deepEqual(used(versioned),['chosen'],'a Node outside the project that its own folder links to');
  rmSync(shared,{recursive:true});
  // The project's own Node stays out when another folder links to it.
  const own=join(directory,'node_modules','.bin'),link=at('link/node_modules/.bin');
  mkdirSync(own);
  writeFileSync(join(own,'node'),record('own'),{mode:0o755});
  symlinkSync(join(own,'node'),join(link,'node'));
  assert.deepEqual(used(link),['system']);
  // A script without a #! line finds its Node from its own place, and a command that gives no answer stops nothing when another Node comes first.
  const bare=at('bare/node_modules/.bin');
  writeFileSync(join(bare,'node'),`exec "\${0%/*}/../../node24" "$@"\n`,{mode:0o755});
  writeFileSync(join(other,'bare','node24'),record('chosen'),{mode:0o755});
  assert.deepEqual(used(bare),['chosen'],'a script without a #! line');
  const locked=at('locked/node_modules/.bin');
  writeFileSync(join(locked,'node'),'',{mode:0o111});
  const unread=checkWithPath(directory,[system,locked],tools);
  assert.equal(JSON.parse(unread.stdout).verdict,'pass',unread.stderr);
  // A script that runs the next Node on the path does not start itself again.
  const next=at('next/node_modules/.bin');
  writeFileSync(join(next,'node'),`#!/bin/sh\nIFS=:\nfor dir in $PATH; do [ "$dir" != '${next}' ] && [ -x "$dir/node" ] && exec "$dir/node" "$@"; done\nexit 1\n`,{mode:0o755});
  assert.deepEqual(used(next),['system']);
  // Only an npx cache below the project's node_modules can hold a chosen Node.
  const nested=join(directory,'node_modules','other','node_modules','.bin');
  mkdirSync(nested,{recursive:true});
  symlinkSync(join(real,'node24'),join(nested,'node'));
  assert.deepEqual(used(nested),['system'],'a link in a nested tool folder of the project');
  // A tool that lies beside the Node is not declared by the commit.
  writeFileSync(join(directory,'package.json'),JSON.stringify({scripts:{test:'mnmx-beside-tool'}}));
  commit(directory);
  const linked=at('linked/node_modules/.bin');
  symlinkSync(process.execPath,join(real,'real-node'));
  symlinkSync(join(real,'real-node'),join(linked,'node'));
  const check=invoke(directory,['check','demo'],{...process.env,PATH:[linked,process.env.PATH].join(delimiter)});
  assert.equal(JSON.parse(check.stdout).verdict,'fail',check.stderr);
 });
}));

test('starter puts the chosen Node itself on the path, where the test cannot remove it',{skip:process.platform==='win32'},()=>temporary(directory=>{
 git(directory,'init','-q');
 temporary(other=>{
  const bin=join(other,'node_modules','.bin'),real=join(other,'node_modules','node','bin'),temp=join(directory,'relative');
  for(const dir of [bin,real,temp])mkdirSync(dir,{recursive:true});
  cpSync(realpathSync(process.execPath),join(real,'node'));
  symlinkSync('../node/bin/node',join(bin,'node'));
  writeFileSync(join(directory,'.gitignore'),'relative\n');
  const chosen=`if(process.execPath!==${JSON.stringify(realpathSync(join(real,'node')))})throw Error(process.execPath);`;
  writeFileSync(join(directory,'test.cjs'),`${chosen}
const {execSync,spawnSync}=require('node:child_process'),fs=require('node:fs');
const found=execSync('command -v node').toString().trim();
if(fs.realpathSync(found)!==process.execPath)throw Error(found);
if(process.argv0!=='node')throw Error(process.argv0);
if(process.env.DYLD_LIBRARY_PATH!=='./lib')throw Error('a variable was lost');
if(spawnSync('node',['-p','process.argv0'],{argv0:'worker'}).stdout.toString().trim()!=='worker')throw Error('argv0');
if(require('node:path').dirname(process.cwd())!==fs.realpathSync(require('node:os').tmpdir())&&!process.env.MNMX_TEST_RELATIVE)throw Error('the checkout moved');
if(fs.readdirSync('.git').some(name=>name.includes('node')))throw Error('.git');
fs.rmSync('.git',{recursive:true});
`);
  writeFileSync(join(directory,'after.cjs'),chosen);
  writeFileSync(join(directory,'package.json'),JSON.stringify({scripts:{test:'DYLD_LIBRARY_PATH=./lib node test.cjs && node after.cjs'}}));
  commit(directory);
  assert.equal(invoke(directory,['init']).status,0);
  const env={...process.env,PATH:[bin,process.env.PATH].join(delimiter)};
  for(const TMPDIR of [process.env.TMPDIR??tmpdir(),'relative']){
   const check=invoke(directory,['check','demo'],{...env,TMPDIR,...(TMPDIR==='relative'&&{MNMX_TEST_RELATIVE:'1'})});
   assert.equal(check.status,0,check.stderr);
   assert.equal(JSON.parse(check.stdout).verdict,'pass',check.stderr);
  }
  assert.deepEqual(readdirSync(temp),[]);
  // Behind a script from elsewhere that adds packages, the chosen Node itself is used.
  writeFileSync(join(other,'adds'),`#!/bin/sh\nexport NODE_PATH='${other}'\nexec '${join(real,'node')}' "$@"\n`,{mode:0o755});
  rmSync(join(bin,'node'));
  symlinkSync(join(other,'adds'),join(bin,'node'));
  const behind=invoke(directory,['check','demo'],env);
  assert.equal(JSON.parse(behind.stdout).verdict,'pass',behind.stderr);
  const colon=join(other,'a:b');
  mkdirSync(colon);
  const refused=invoke(directory,['check','demo'],{...env,TMPDIR:colon});
  assert.equal(refused.status,2,refused.stderr);
  assert.match(JSON.parse(refused.stderr).error,/separates folders on PATH\. Set TMPDIR/);
  assert.deepEqual(readdirSync(colon),[]);
 });
}));

test('starter leaves out the packages that a pnpm-style node script adds',{skip:process.platform==='win32'},()=>temporary(directory=>{
 git(directory,'init','-q');
 writeFileSync(join(directory,'package.json'),JSON.stringify({scripts:{test:'node test.cjs'}}));
 writeFileSync(join(directory,'test.cjs'),"const child=require('node:child_process').spawn('node',['-e','process.on(\"SIGTERM\",()=>process.exit(7));setInterval(()=>{},1000);console.log(1)']);child.stdout.once('data',()=>child.kill());child.on('exit',code=>process.exit(code===7?0:1));");
 commit(directory);
 assert.equal(invoke(directory,['init']).status,0);
 temporary(other=>{
  const bin=join(other,'node_modules','.bin'),packages=join(other,'node_modules','.pnpm','node_modules');
  mkdirSync(bin,{recursive:true});
  mkdirSync(join(packages,'mnmx-undeclared'),{recursive:true});
  writeFileSync(join(packages,'mnmx-undeclared','index.js'),'');
  writeFileSync(join(bin,'node'),`#!/bin/sh\necho 'Using this Node'\nexport NODE_PATH='${packages}'\n'${process.execPath}' "$@"\nstatus=$?\necho done\nexit $status\n`,{mode:0o755});
  const verdict=()=>{const check=invoke(directory,['check','demo'],{...process.env,PATH:[bin,process.env.PATH].join(delimiter)});return JSON.parse(check.stdout).verdict;};
  assert.equal(verdict(),'pass','a signal reaches the Node that the test started');
  writeFileSync(join(directory,'test.cjs'),"require('mnmx-undeclared')");
  commit(directory);
  assert.equal(verdict(),'fail');
  // A program that is a Node only with a variable from its script must not run without it.
  const app=join(other,'app');
  writeFileSync(app,`#!/bin/sh\n[ "$AS_NODE" = 1 ] || { echo window; exit 0; }\n[ "$1" = -p ] && { echo 'mnmx-node=${app}=mnmx-node'; exit 0; }\nexec '${process.execPath}' "$@"\n`,{mode:0o755});
  writeFileSync(join(bin,'node'),`#!/bin/sh\nAS_NODE=1 exec '${app}' "$@"\n`,{mode:0o755});
  assert.equal(verdict(),'fail');
 });
}));

test('starter never runs a node script that it cannot confirm, and tests with the Node that runs mnmx instead',{skip:process.platform==='win32'},()=>temporary(directory=>{
 git(directory,'init','-q');
 const test=(text:string)=>{writeFileSync(join(directory,'package.json'),JSON.stringify({scripts:{test:text}}));commit(directory);};
 writeFileSync(join(directory,'.gitignore'),'node_modules\n');
 test(`node -e "if(process.execPath!=='${realpathSync(process.execPath)}')throw Error(process.execPath)"`);
 assert.equal(invoke(directory,['init']).status,0);
 temporary(other=>{
  const packages=join(other,'node_modules'),bin=join(packages,'.bin'),tools=join(other,'tools'),system=join(other,'system');
  for(const dir of [bin,tools,system,join(packages,'mnmx-undeclared'),join(packages,'app')])mkdirSync(dir,{recursive:true});
  writeFileSync(join(packages,'mnmx-undeclared','index.js'),'');
  const script=(path:string,text:string)=>writeFileSync(path,'#!/bin/sh\n'+text,{mode:0o755});
  // PATH holds no dirname here, so the scripts take the folder from $0 themselves.
  // Like Electron: a Node only with a variable, which says that it is itself the Node.
  const app=join(packages,'app','app'),self=join(packages,'app','self.cjs'),node=`exec '${process.execPath}' --require '${self}' "$@"\n`;
  writeFileSync(self,`Object.defineProperty(process,'execPath',{value:'${app}'})`);
  const load=join(other,'load.cjs'),again=join(other,'again'),outside=join(other,'outside'),run=`exec '${process.execPath}' "$@"\n`;
  writeFileSync(load,`const m=require('node:module'),paths=m._nodeModulePaths;m._nodeModulePaths=from=>[...paths(from),'${packages}']`);
  symlinkSync(bin,again);
  mkdirSync(join(other,'more'));
  symlinkSync(process.execPath,join(packages,'real-node'));
  for(const dir of [bin,other])symlinkSync(process.execPath,join(dir,'beside-node'));
  for(const dir of [bin,join(other,'more')])script(join(dir,'mnmx-undeclared-tool'),'exit 0\n');
  const undeclared=join(directory,'node_modules','node','bin','node');
  mkdirSync(join(directory,'node_modules','node','bin'),{recursive:true});
  cpSync(realpathSync(process.execPath),undeclared);
  const forms:{[name: string]: () => void}={
   'a program that needs a variable':()=>{script(app,'[ "$AS_NODE" = 1 ] || exit 1\n'+node);script(join(bin,'node'),`export NODE_PATH="\${0%/*}/.."\nAS_NODE=1 exec "\${0%/*}/../app/app" "$@"\n`);},
   'a program that adds packages itself':()=>{script(app,`export NODE_PATH='${packages}'\n`+node);script(join(bin,'node'),`exec '${app}' "$@"\n`);},
   'a script with no answer':()=>script(join(bin,'node'),`[ "$1" = -p ] && exit 1\nexport NODE_PATH='${packages}'\nexec '${process.execPath}' "$@"\n`),
   'a link to a script elsewhere':()=>{script(outside,`export NODE_PATH='${packages}'\nexec '${process.execPath}' "$@"\n`);rmSync(join(bin,'node'));symlinkSync(outside,join(bin,'node'));},
   'a link to a script elsewhere that adds a tool folder':()=>script(outside,`export PATH="$PATH:${join(packages,'app','node_modules','.bin')}"\n`+run),
   'one that puts back the tool folder it came from':()=>script(outside,`export PATH="${bin}:$PATH"\n`+run),
   'one that puts it back under another name':()=>script(outside,`export PATH="${again}:$PATH"\n`+run),
   'one that adds a folder with an ordinary name':()=>script(outside,`export PATH="${join(other,'more')}:$PATH"\n`+run),
   'one that sets NODE_OPTIONS':()=>script(outside,`export NODE_OPTIONS='--require ${load}'\n`+run),
   'one that sets the options through npm':()=>script(outside,`export npm_config_node_options='--require ${load}'\n`+run),
   'one that gives Node an option':()=>script(outside,`exec '${process.execPath}' --require '${load}' "$@"\n`),
   'one that finds its Node above its own name':()=>script(outside,`exec "\${0%/*}/../real-node" "$@"\n`),
   'one that finds its Node beside its own name':()=>script(outside,`exec "\${0%/*}/beside-node" "$@"\n`),
   "one that runs the project's own Node":()=>script(outside,`exec '${undeclared}' "$@"\n`),
  };
  mkdirSync(join(packages,'app','node_modules','.bin'),{recursive:true});
  script(join(packages,'app','node_modules','.bin','mnmx-undeclared-tool'),'exit 0\n');
  const verdict=(folders=[bin])=>{const check=checkWithPath(directory,folders,tools);return JSON.parse(check.stdout).verdict;};
  const good=readFileSync(join(directory,'package.json'),'utf8');
  for(const [name,make] of Object.entries(forms)){
   make();
   writeFileSync(join(directory,'package.json'),good);commit(directory);
   assert.equal(verdict(),'pass',name);
   test('node -e "require(\'mnmx-undeclared\')"');
   assert.equal(verdict(),'fail',name);
   test('node -e "require(\'child_process\').execFileSync(\'mnmx-undeclared-tool\')"');
   assert.equal(verdict(),'fail',name);
  }
  // Another Node that comes first still runs the test.
  test('node -e "process.exit(1)"');
  script(join(bin,'node'),'exit 1\n');
  script(join(system,'node'),`case "$*" in *npm*) exec '${process.execPath}' "$@";; esac\nexit 0\n`);
  assert.equal(verdict([system,bin]),'pass');
  assert.equal(verdict([bin,system]),'fail');
  const next=join(other,'next');
  mkdirSync(next);
  script(join(next,'node'),`IFS=:\nfor dir in $PATH; do [ "$dir" != '${next}' ] && [ -x "$dir/node" ] && exec "$dir/node" "$@"; done\nexit 1\n`);
  assert.equal(verdict([next,bin,system]),'pass','a script that runs the next Node on the path');
  // Without any other Node, one below the project's own packages is replaced too.
  const nested=join(directory,'node_modules','other','node_modules','.bin');
  mkdirSync(nested,{recursive:true});
  symlinkSync(process.execPath,join(nested,'node'));
  writeFileSync(join(directory,'package.json'),good);commit(directory);
  assert.equal(verdict([nested]),'pass');
  // The project's own Node stays out even when it runs mnmx.
  test('node -e "process.exit(0)"');
  const own=spawnSync(undeclared,[cli,'check','demo'],{cwd:directory,encoding:'utf8',env:{...process.env,PATH:[bin,tools].join(delimiter)}});
  assert.equal(own.status,1,own.stderr+own.signal+own.error);
  assert.equal(JSON.parse(own.stdout).verdict,'fail',own.stderr);
 });
}));

test('starter tests with a version manager that chooses its Node per folder',{skip:process.platform==='win32'},()=>temporary(directory=>{
 git(directory,'init','-q');
 mkdirSync(join(directory,'sub'));
 writeFileSync(join(directory,'sub','.wanted'),'');
 writeFileSync(join(directory,'package.json'),JSON.stringify({scripts:{test:'cd sub && node -e "process.exit(0)"'}}));
 commit(directory);
 assert.equal(invoke(directory,['init']).status,0);
 temporary(other=>{
  const bin=join(other,'node_modules','.bin'),manager=join(other,'manager');
  mkdirSync(bin,{recursive:true});
  // At the top of the checkout it chooses another Node, which runs npm but fails the test.
  const other24=join(other,'node24');
  writeFileSync(other24,`#!/bin/sh\ncase "$1" in -p) echo 'mnmx-node=${other24}=mnmx-node';; *npm*) exec '${process.execPath}' "$@";; *) exit 1;; esac\n`,{mode:0o755});
  writeFileSync(manager,`#!/bin/sh\n[ -e .wanted ] && exec '${process.execPath}' "$@"\nexec '${other24}' "$@"\n`,{mode:0o755});
  symlinkSync(manager,join(bin,'node'));
  const check=invoke(directory,['check','demo'],{...process.env,PATH:[bin,process.env.PATH].join(delimiter)});
  assert.equal(JSON.parse(check.stdout).verdict,'pass',check.stderr);
 });
}));

test('starter runs below a file named node_modules and names a folder that it cannot list',{skip:process.platform==='win32'||process.getuid?.()===0},()=>temporary(directory=>{
 git(directory,'init','-q');
 writeFileSync(join(directory,'package.json'),JSON.stringify({scripts:{test:'node -e "process.exit(0)"'}}));
 commit(directory);
 assert.equal(invoke(directory,['init']).status,0);
 temporary(other=>{
  const temp=join(other,'scratch'),found=join(other,'node_modules'),env={...process.env,TMPDIR:temp,TEMP:temp};
  mkdirSync(temp);
  writeFileSync(found,'');
  const check=invoke(directory,['check','demo'],env);
  assert.equal(check.status,0,check.stderr);
  rmSync(found);
  mkdirSync(found);
  chmodSync(found,0o311);
  try {
   const blocked=invoke(directory,['check','demo'],env);
   assert.equal(blocked.status,2,blocked.stderr);
   assert.match(JSON.parse(blocked.stderr).error,/\(found .*node_modules\)\. Set TMPDIR/);
  } finally {chmodSync(found,0o755);}
 });
}));

test('starter runs below a parent folder whose node_modules holds only a cache',()=>temporary(directory=>{
 git(directory,'init','-q');
 writeFileSync(join(directory,'package.json'),JSON.stringify({scripts:{test:'node -e "process.exit(0)"'}}));
 commit(directory);
 assert.equal(invoke(directory,['init']).status,0);
 temporary(other=>{
  const temp=join(other,'scratch');
  mkdirSync(join(other,'node_modules','.cache'),{recursive:true});
  mkdirSync(temp);
  const check=invoke(directory,['check','demo'],{...process.env,TMPDIR:temp,TEMP:temp});
  assert.equal(check.status,0,check.stderr);
  assert.equal(JSON.parse(check.stdout).verdict,'pass');
 });
}));

test('starter refuses a temporary checkout that would restore an old test tool',()=>temporary(directory=>{
 git(directory,'init','-q');
 writeFileSync(join(directory,'package.json'),JSON.stringify({scripts:{test:'mnmx-temp-check'}}));
 commit(directory);
 assert.equal(invoke(directory,['init']).status,0);
 temporary(other=>{
  for(const parent of [directory,other]){
   const bin=join(parent,'node_modules','.bin'),temp=join(parent,'scratch');
   mkdirSync(bin,{recursive:true});
   mkdirSync(temp);
   writeFileSync(join(bin,'mnmx-temp-check'),'#!/bin/sh\nexit 0\n',{mode:0o755});
   const blocked=invoke(directory,['check','demo'],{...process.env,TMPDIR:temp,TEMP:temp});
   assert.equal(blocked.status,2,blocked.stderr);
   assert.match(JSON.parse(blocked.stderr).error,/outside npm projects/);
   assert.deepEqual(readdirSync(temp).filter(name=>name.startsWith('mnmx-')),[]);
  }
 });
 const retry=invoke(directory,['check','demo']);
 assert.equal(retry.status,1,retry.stderr);
 assert.equal(JSON.parse(retry.stdout).verdict,'fail');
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
 engineOnlyProject(directory);
 const goals=[{id:'user.goal',owner:'op:ada',statement:'Deliver the project outcome',nextReview:{on:'release'}}];
 mkdirSync(join(directory,'goals'));
 writeFileSync(join(directory,'goals/goals.json'),JSON.stringify(goals));
 const custom='export default () => {throw Error("custom adapter")};';
 writeFileSync(join(directory,'mnmx.config.mjs'),custom);
 for(let i=0;i<2;i++){
   const result=invoke(directory,['init','--goals']);
   assert.equal(result.status,0,result.stderr);
   assert.deepEqual(JSON.parse(result.stdout).eligible,['user.goal']);
   assert.equal(JSON.parse(result.stdout).next,'npx --no-install mnmx --help');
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

test('an ordinary clone explains missing local decisions without writing anything, and a linked worktree still reads',()=>temporary(directory=>{
 const original=join(directory,'original'),copy=join(directory,'copy'),linked=join(directory,'linked');
 mkdirSync(original);project(original);
 const initialized=invoke(original,['init']);assert.equal(initialized.status,0,initialized.stderr);
 const created=invoke(original,['project','create','packages/search','--outcome','demo','--statement','Users can find indexed content.']);assert.equal(created.status,0,created.stderr);
 commit(original);
 git(directory,'clone','-q',original,copy);
 git(original,'worktree','add','-q','--detach',linked);
 const index=()=>readFileSync(join(copy,'.git','index'));
 const refs=git(copy,'for-each-ref'),before=index(),saved=checkoutState(original);
 for(const [where,goal] of [[copy,'demo'],[join(copy,'packages/search'),'project.queue']] as const){
  const read=invoke(where,['read',goal]);
  const output=read.stdout+read.stderr;
  assert.notEqual(read.status,0);
  assert.match(output,/This checkout has no saved history here/);
  assert.match(output,/npx --no-install mnmx init --goals/);
  assert.match(output,/does not bring back earlier decisions/);
  assert.equal(realpathSync(advisedDirectory(errorText(read))),realpathSync(where));
  assert.doesNotMatch(output,/original checkout|pilot (runs|replay)|COMMIT|public\.json|mnmx-pilot|ENOENT/);
 }
 assert.equal(git(copy,'for-each-ref'),refs);
 assert.deepEqual(checkoutState(original),saved);
 assert.deepEqual(index(),before);
 assert.equal(existsSync(join(copy,'.git','mnmx-pilot')),false);
 const worktree=invoke(linked,['read','demo']);assert.equal(worktree.status,0,worktree.stderr);
 assert.equal(JSON.parse(worktree.stdout).goal.id,'demo');
}));

test('a child project pulled into the original checkout is not reported as a checkout without state',()=>temporary(directory=>{
 const original=join(directory,'original'),copy=join(directory,'copy');
 mkdirSync(original);project(original);
 assert.equal(invoke(original,['init']).status,0);commit(original);
 git(directory,'clone','-q',original,copy);
 const created=invoke(copy,['project','create','packages/search','--outcome','demo','--statement','Users can find indexed content.']);assert.equal(created.status,0,created.stderr);
 commit(copy);
 git(original,'pull','-q',copy,'HEAD');
 const refs=git(original,'for-each-ref'),index=readFileSync(join(original,'.git','index')),saved=checkoutState(original);
 const read=invoke(join(original,'packages/search'),['read','project.queue']);
 const output=read.stdout+read.stderr;
 assert.notEqual(read.status,0);
 assert.doesNotMatch(output,/original checkout|pilot (runs|replay)/);
 assert.match(output,/This checkout has no saved history here/);
 assert.equal(realpathSync(advisedDirectory(errorText(read))),realpathSync(join(original,'packages/search')));
 assert.equal(git(original,'for-each-ref'),refs);
 assert.deepEqual(readFileSync(join(original,'.git','index')),index);
 assert.deepEqual(checkoutState(original),saved);
 assert.equal(existsSync(join(original,'packages/search/.git')),false);
 const started=invoke(join(original,'packages/search'),['init','--goals']);assert.equal(started.status,0,started.stderr);
 const after=invoke(join(original,'packages/search'),['read','project.queue']);assert.equal(after.status,0,after.stderr);
}));

test('a child project moved with git mv in the original checkout is told its history is missing at this path',()=>temporary(directory=>{
 project(directory);
 assert.equal(invoke(directory,['init']).status,0);
 assert.equal(invoke(directory,['project','create','packages/search','--outcome','demo','--statement','Users can find indexed content.']).status,0);
 commit(directory);
 git(directory,'mv','packages/search','packages/find');commit(directory);
 const saved=checkoutState(directory);
 const read=invoke(join(directory,'packages/find'),['read','project.queue']);
 const output=read.stdout+read.stderr;
 assert.notEqual(read.status,0);
 assert.match(output,/This checkout has no saved history here/);
 assert.match(output,/does not bring back earlier decisions/);
 assert.equal(realpathSync(advisedDirectory(errorText(read))),realpathSync(join(directory,'packages/find')));
 assert.doesNotMatch(output,/original checkout|pilot (runs|replay)/);
 assert.deepEqual(checkoutState(directory),saved);
 const started=invoke(join(directory,'packages/find'),['init','--goals']);assert.equal(started.status,0,started.stderr);
 const after=invoke(join(directory,'packages/find'),['read','project.queue']);assert.equal(after.status,0,after.stderr);
}));

test('an unreadable saved state reports the read error instead of missing-history advice',{skip:process.getuid?.()===0 && 'root can read any directory'},()=>temporary(directory=>{
 project(directory);
 assert.equal(invoke(directory,['init']).status,0);
 assert.equal(invoke(directory,['project','create','packages/search','--outcome','demo','--statement','Users can find indexed content.']).status,0);
 commit(directory);
 const state=join(directory,'.git','mnmx-pilot'),mode=statSync(state).mode&0o777;
 chmodSync(state,0);
 try{
  for(const [where,goal] of [[directory,'demo'],[join(directory,'packages/search'),'project.queue']] as const){
   const read=invoke(where,['read',goal]);
   const output=read.stdout+read.stderr;
   assert.notEqual(read.status,0);
   assert.match(output,/EACCES|permission denied/i);
   assert.doesNotMatch(output,/no saved history here|init --goals/);
  }
 }finally{chmodSync(state,mode);}
 assert.equal(invoke(directory,['read','demo']).status,0);
}));

test('a copy without Git history gets first-commit advice and no saved state',()=>temporary(directory=>{
 const original=join(directory,'original'),copy=join(directory,'copy');
 mkdirSync(original);project(original);
 assert.equal(invoke(original,['init']).status,0);
 assert.equal(invoke(original,['project','create','packages/search','--outcome','demo','--statement','Users can find indexed content.']).status,0);
 commit(original);
 cpSync(original,copy,{recursive:true,filter:source=>basename(source)!=='.git'});
 git(copy,'init','-q');
 const saved=checkoutState(copy);
 for(const [where,goal] of [[copy,'demo'],[join(copy,'packages/search'),'project.queue']] as const){
  const read=invoke(where,['read',goal]);
  assert.notEqual(read.status,0);
  assert.match(read.stdout+read.stderr,/Create your first commit, then/);
  assert.doesNotMatch(read.stdout+read.stderr,/no saved history here/);
 }
 assert.deepEqual(checkoutState(copy),saved);
 assert.equal(existsSync(join(copy,'.git','mnmx-pilot')),false);
}));

test('a clone that ran init --goals can read demo',()=>temporary(directory=>{
 const original=join(directory,'original'),copy=join(directory,'copy');
 mkdirSync(original);project(original);
 assert.equal(invoke(original,['init']).status,0);commit(original);
 git(directory,'clone','-q',original,copy);
 const started=invoke(copy,['init','--goals']);assert.equal(started.status,0,started.stderr);
 const saved=checkoutState(copy);
 const read=invoke(copy,['read','demo']);assert.equal(read.status,0,read.stderr);
 assert.equal(JSON.parse(read.stdout).goal.id,'demo');
 assert.deepEqual(checkoutState(copy),saved);
}));

// Saved history that is missing or unfinished: the printed advice must lead to a working read.
function cloneWithChild(directory: string) {
 const original=join(directory,'original'),copy=join(directory,'copy');
 mkdirSync(original);project(original);
 assert.equal(invoke(original,['init']).status,0);commit(original);
 git(directory,'clone','-q',original,copy);
 const made=invoke(copy,['project','create','packages/new','--outcome','demo','--statement','New work is tracked.']);
 assert.equal(made.status,0,made.stderr);
 return {copy,state:join(copy,'.git','mnmx-pilot')};
}
function sentences(message: string) {return message.split(/[.!?](?:\s|$)/).filter(Boolean).length;}
function errorText(result: {stderr: string}) {try{return String(JSON.parse(result.stderr).error);}catch{return result.stderr.trim();}}
/** The project directory that the no-saved-history advice names; it is the end of the message. */
function advisedDirectory(message: string) {const directory=/run it in the project directory (.+)$/.exec(message)?.[1];assert.ok(directory,message);return directory;}

test('init after project create in a clone completes the root identity so read demo works',()=>temporary(directory=>{
 const {copy,state}=cloneWithChild(directory);
 assert.deepEqual(readdirSync(state),['projects']);
 const before=invoke(copy,['read','demo']);assert.notEqual(before.status,0);
 assert.match(before.stderr,/mnmx init --goals/);
 const childFiles=readdirSync(join(state,'projects'),{recursive:true,encoding:'utf8'}).sort();
 const started=invoke(copy,['init','--goals']);assert.equal(started.status,0,started.stderr);
 assert.equal(JSON.parse(started.stdout).identity,'created');
 const read=invoke(copy,['read','demo']);assert.equal(read.status,0,read.stderr);
 assert.deepEqual(readdirSync(join(state,'projects'),{recursive:true,encoding:'utf8'}).sort(),childFiles);
 const again=invoke(copy,['init','--goals']);assert.equal(JSON.parse(again.stdout).identity,'found');
}));

test('init fills an empty state folder and reports it created the identity',()=>temporary(directory=>{
 const copy=join(directory,'copy');mkdirSync(copy);project(copy);
 assert.equal(invoke(copy,['init']).status,0);
 rmSync(join(copy,'.git','mnmx-pilot'),{recursive:true});mkdirSync(join(copy,'.git','mnmx-pilot'));
 const before=invoke(copy,['read','demo']);assert.notEqual(before.status,0);
 assert.match(before.stderr,/mnmx init --goals/);
 const started=invoke(copy,['init','--goals']);assert.equal(started.status,0,started.stderr);
 assert.equal(JSON.parse(started.stdout).identity,'created');
 assert.equal(invoke(copy,['read','demo']).status,0);
}));

test('a state folder with only audit.git history is refused by read and init without a new key',()=>temporary(directory=>{
 const {copy,state}=cloneWithChild(directory);
 assert.equal(invoke(copy,['init','--goals']).status,0);
 const audit=join(state,'audit.git');
 // Give the history a ref so it counts as saved audit history.
 const commitId=git(copy,'rev-parse','HEAD');
 git(audit,'fetch','--no-tags','-q',join(copy,'.git'),commitId+':refs/pilot/candidates/'+commitId);
 const publicJson=readFileSync(join(state,'public.json'));
 const privateJson=readFileSync(join(state,'private.json'));
 rmSync(join(state,'public.json'));rmSync(join(state,'private.json'));
 const snapshot=()=>readdirSync(audit,{recursive:true,encoding:'utf8'}).sort().filter(n=>statSync(join(audit,n)).isFile()).map(n=>[n,readFileSync(join(audit,n),'base64')]);
 const saved=snapshot();
 for(const args of [['read','demo'],['init','--goals']]){
  const result=invoke(copy,args);assert.notEqual(result.status,0);
  assert.match(errorText(result),/public\.json is missing/);
  assert.match(errorText(result),/Saved decisions may still be there/);
  assert.doesNotMatch(errorText(result),/pilot (runs|replay)|COMMIT/);
  assert.ok(sentences(errorText(result))<=3,errorText(result));
  assert.equal(existsSync(join(state,'private.json')),false);
  assert.equal(existsSync(join(state,'public.json')),false);
  assert.deepEqual(snapshot(),saved);
 }
 // Restoring the public key file makes the read work again.
 writeFileSync(join(state,'public.json'),publicJson);writeFileSync(join(state,'private.json'),privateJson);
 assert.equal(invoke(copy,['read','demo']).status,0);
}));

test('a state folder with public.json removed but history present is refused, and restoring it fixes read',()=>temporary(directory=>{
 const {copy,state}=cloneWithChild(directory);
 assert.equal(invoke(copy,['init','--goals']).status,0);
 const sha=git(copy,'rev-parse','HEAD');
 git(join(state,'audit.git'),'fetch','--no-tags','-q',join(copy,'.git'),sha+':refs/pilot/candidates/'+sha);
 const saved=readFileSync(join(state,'public.json'));
 rmSync(join(state,'public.json'));
 const refused=invoke(copy,['init','--goals']);assert.notEqual(refused.status,0);
 assert.match(errorText(refused),/public\.json is missing/);
 assert.equal(existsSync(join(state,'public.json')),false);
 writeFileSync(join(state,'public.json'),saved);
 assert.equal(invoke(copy,['read','demo']).status,0);
}));

test('init rebuilds public.json from a restored private key without replacing it',()=>temporary(directory=>{
 const copy=join(directory,'copy');mkdirSync(copy);project(copy);
 assert.equal(invoke(copy,['init']).status,0);
 const state=join(copy,'.git','mnmx-pilot');
 const privateKey=readFileSync(join(state,'private.json')),publicKey=readFileSync(join(state,'public.json'));
 rmSync(join(state,'public.json'));
 assert.notEqual(invoke(copy,['read','demo']).status,0);
 const started=invoke(copy,['init','--goals']);assert.equal(started.status,0,started.stderr);
 assert.deepEqual(readFileSync(join(state,'private.json')),privateKey);
 assert.deepEqual(readFileSync(join(state,'public.json')),publicKey);
 assert.equal(invoke(copy,['read','demo']).status,0);
}));

test('two init --goals commands at once leave one identity and both succeed',async()=>{
 const directory=mkdtempSync(join(tmpdir(),'mnmx-cli-'));
 try{
  const {copy,state}=cloneWithChild(directory);
  const run=()=>new Promise<number|null>(done=>execFile(process.execPath,[cli,'init','--goals'],{cwd:copy,timeout:30000},error=>done(error?(error as {code?:number}).code??1:0)));
  const codes=await Promise.all([run(),run(),run()]);
  assert.deepEqual(codes,[0,0,0]);
  const keys=JSON.parse(readFileSync(join(state,'private.json'),'utf8'));
  const trusted=JSON.parse(readFileSync(join(state,'public.json'),'utf8'));
  assert.deepEqual(Object.keys(keys).sort(),Object.keys(trusted).sort());
  assert.deepEqual(readdirSync(state).sort(),['audit.git','private.json','projects','public.json']);
  assert.equal(invoke(copy,['read','demo']).status,0);
 }finally{rmSync(directory,{recursive:true,force:true});}
});

test('init finishes an interrupted run that left only an empty audit.git',()=>temporary(directory=>{
 const copy=join(directory,'copy');mkdirSync(copy);project(copy);
 const state=join(copy,'.git','mnmx-pilot');
 mkdirSync(join(state,'audit.git'),{recursive:true});
 assert.notEqual(invoke(copy,['read','demo']).status,0);
 const started=invoke(copy,['init','--goals']);assert.equal(started.status,0,started.stderr);
 assert.equal(JSON.parse(started.stdout).identity,'created');
 assert.equal(invoke(copy,['read','demo']).status,0);
 // A bare repository without refs, as left by an init that stopped before writing keys.
 const second=join(directory,'second');mkdirSync(second);project(second);
 git(join(second,'.git'),'init','--bare','-q','mnmx-pilot/audit.git');
 assert.equal(invoke(second,['init','--goals']).status,0);
 assert.equal(invoke(second,['read','demo']).status,0);
}));

test('missing saved history errors keep code ENOENT and the original cause, and stay within three sentences',async()=>{
 const {localPilot}=await import('./pilot.ts');
 const {projectQueue}=await import('./project.ts');
 const directory=mkdtempSync(join(tmpdir(),'mnmx-cli-'));
 try{
  const {copy}=cloneWithChild(directory);
  const fallbacks=[()=>localPilot(copy),()=>projectQueue(copy)].map(call=>{
   try{call();return 'adapter';}
   catch(error){
    const e=error as NodeJS.ErrnoException;
    assert.equal(e.code,'ENOENT');
    assert.equal((e.cause as NodeJS.ErrnoException).code,'ENOENT');
    assert.ok(sentences(e.message)<=3,e.message);
    assert.match(e.message,/mnmx init --goals/);
    return e.message;
   }
  });
  assert.ok(fallbacks.every(message=>message!=='adapter'));
  assert.doesNotMatch(fallbacks[1]!,/loop --status/);
  assert.match(fallbacks[1]!,/project directory \S+\/copy$/);
 }finally{rmSync(directory,{recursive:true,force:true});}
});

test('audit history with only an imported candidate is refused as damaged, not reported as signed decisions',()=>temporary(directory=>{
 const {copy,state}=cloneWithChild(directory);
 assert.equal(invoke(copy,['init','--goals']).status,0);
 const sha=git(copy,'rev-parse','HEAD'),audit=join(state,'audit.git'),keys=join(state,'public.json');
 // A submission that stopped after importing its candidate leaves this ref and no decision.
 git(audit,'fetch','--no-tags','-q',join(copy,'.git'),sha+':refs/pilot/candidates/'+sha);
 const saved=readFileSync(keys);rmSync(keys);
 for(const args of [['read','demo'],['init','--goals']]){
  const result=invoke(copy,args);assert.notEqual(result.status,0);
  assert.match(errorText(result),/public\.json is missing/);
  assert.match(errorText(result),/Saved decisions may still be there/);
  assert.doesNotMatch(errorText(result),/[Ss]igned decisions/);
  assert.ok(sentences(errorText(result))<=3,errorText(result));
 }
 // Following the advice with the trusted keys shows there is no signed decision to verify.
 writeFileSync(keys,saved);
 const runs=invoke(copy,['pilot','runs',audit,keys,'demo',sha]);
 assert.notEqual(runs.status,0);
 assert.match(errorText(runs),/No signed pilot history/);
 assert.equal(invoke(copy,['read','demo']).status,0);
}));

test('audit history without public.json is not reported as missing through localPilot and projectQueue',async()=>{
 const {localPilot}=await import('./pilot.ts');
 const {projectQueue}=await import('./project.ts');
 const directory=mkdtempSync(join(tmpdir(),'mnmx-cli-'));
 try{
  const {copy,state}=cloneWithChild(directory);
  assert.equal(invoke(copy,['init','--goals']).status,0);
  const sha=git(copy,'rev-parse','HEAD');
  git(join(state,'audit.git'),'fetch','--no-tags','-q',join(copy,'.git'),sha+':refs/pilot/candidates/'+sha);
  rmSync(join(state,'public.json'));
  for(const call of [()=>localPilot(copy),()=>projectQueue(copy)]){
   // An adapter that supplies a fallback for a missing file must not hide this history.
   const adapter=()=>{try{call();return 'opened';}catch(error){if((error as NodeJS.ErrnoException).code==='ENOENT')return 'fallback';throw error;}};
   assert.throws(adapter,(error:NodeJS.ErrnoException)=>{
    assert.notEqual(error.code,'ENOENT');
    assert.equal(error.cause,undefined);
    assert.match(error.message,/public\.json is missing/);
    return true;
   });
  }
  assert.equal(existsSync(join(state,'public.json')),false);
 }finally{rmSync(directory,{recursive:true,force:true});}
});

test('init commands at once over an empty audit.git left by an interrupted run all succeed with one identity',async()=>{
 const directory=mkdtempSync(join(tmpdir(),'mnmx-cli-'));
 try{
  for(let round=0;round<4;round++){
   const copy=join(directory,'copy'+round);mkdirSync(copy);project(copy);
   const state=join(copy,'.git','mnmx-pilot');
   mkdirSync(join(state,'audit.git'),{recursive:true});
   const run=()=>new Promise<string>(done=>execFile(process.execPath,[cli,'init','--goals'],{cwd:copy,timeout:30000},(error,stdout,stderr)=>done(error?'failed: '+stderr:'ok')));
   assert.deepEqual(await Promise.all([run(),run(),run()]),['ok','ok','ok']);
   assert.deepEqual(readdirSync(state).sort(),['audit.git','private.json','public.json']);
   assert.ok(existsSync(join(state,'audit.git','HEAD')));
   assert.equal(invoke(copy,['read','demo']).status,0);
  }
 }finally{rmSync(directory,{recursive:true,force:true});}
});

test('a child project without history gets advice naming its own directory',()=>temporary(directory=>{
 const {copy,state}=cloneWithChild(directory);
 assert.equal(invoke(copy,['init','--goals']).status,0);
 rmSync(join(state,'projects'),{recursive:true,force:true});
 const child=join(copy,'packages','new');
 const read=invoke(child,['read','project.queue']);assert.notEqual(read.status,0);
 assert.match(errorText(read),/This checkout has no saved history here/);
 assert.equal(realpathSync(advisedDirectory(errorText(read))),realpathSync(child));
 assert.doesNotMatch(errorText(read),/loop --status|pilot (runs|replay)/);
 assert.ok(sentences(errorText(read))<=3,errorText(read));
}));

function childState(state: string) {
 const [name]=readdirSync(join(state,'projects'));
 return join(state,'projects',name!);
}
function addRef(copy: string, audit: string) {
 const sha=git(copy,'rev-parse','HEAD');
 git(audit,'fetch','--no-tags','-q',join(copy,'.git'),sha+':refs/pilot/candidates/'+sha);
 return sha;
}

test('the refusal for audit history without public.json names the folder, and restoring the file fixes read, at the root and for a child',()=>temporary(directory=>{
 const {copy,state}=cloneWithChild(directory);
 assert.equal(invoke(copy,['init','--goals']).status,0);
 const folder=childState(state),child=join(copy,'packages','new');
 for(const [where,dir,goal] of [[state,copy,'demo'],[folder,child,'project.queue']] as const){
  addRef(copy,join(where,'audit.git'));
  const saved=readFileSync(join(where,'public.json'));rmSync(join(where,'public.json'));
  const before=readFileSync(join(where,'private.json'));
  for(const args of [['read',goal],['init','--goals']]){
   const result=invoke(dir,args);assert.notEqual(result.status,0);
   const text=errorText(result);
   assert.ok(sentences(text)<=3,text);
   assert.ok(text.includes(where),text);
   assert.match(text,/public\.json is missing/);
   assert.doesNotMatch(text,/pilot (runs|replay)|COMMIT|remov|replac/);
   assert.equal(existsSync(join(where,'public.json')),false);
   assert.deepEqual(readFileSync(join(where,'private.json')),before);
  }
  writeFileSync(join(where,'public.json'),saved);
  assert.equal(invoke(dir,['read',goal]).status,0);
 }
}));

test('init refuses a non-empty audit.git that is not a repository, names its folder and creates nothing, at the root and for a child',()=>temporary(directory=>{
 const {copy,state}=cloneWithChild(directory);
 const child=join(copy,'packages','new'),folder=childState(state);
 const listing=(path: string)=>readdirSync(path,{recursive:true,encoding:'utf8'}).sort();
 rmSync(join(folder,'public.json'));rmSync(join(folder,'private.json'));
 rmSync(join(folder,'audit.git'),{recursive:true});
 for(const [dir,where] of [[copy,state],[child,folder]] as const){
  rmSync(join(state,'audit.git'),{recursive:true,force:true});
  rmSync(join(where,'audit.git'),{recursive:true,force:true});
  mkdirSync(join(where,'audit.git','objects'),{recursive:true});writeFileSync(join(where,'audit.git','objects','x'),'x');
  const before=listing(where),parent=listing(dirname(where));
  const result=invoke(dir,['init','--goals']);assert.notEqual(result.status,0);
  const text=errorText(result);
  assert.ok(sentences(text)<=3,text);
  assert.ok(text.includes(where),text);
  assert.match(text,/audit\.git is not valid/);
  assert.ok(existsSync(join(where,'audit.git','objects','x')));
  assert.deepEqual(listing(where),before);
  assert.deepEqual(listing(dirname(where)),parent);
  assert.equal(existsSync(join(where,'private.json')),false);
 }
}));

// One table of folder states. Every row is run in a clone, a linked worktree, a child and a path with a space and an apostrophe,
// and the printed advice is followed exactly.
type StateRow={name:string,kind:'absent'|'completable'|'complete'|'damaged',problem?:RegExp,damage:(folder:string,source:string)=>void,fix?:(folder:string)=>void,blocksChildren?:boolean};
const rootUser=process.getuid?.()===0;
const emptyAudit=(folder: string)=>{rmSync(join(folder,'audit.git'),{recursive:true,force:true});git(folder,'init','--bare','-q','audit.git');};
const stateRows:StateRow[]=[
 {name:'absent',kind:'absent',damage:folder=>rmSync(folder,{recursive:true,force:true})},
 {name:'empty folder created by a child',kind:'absent',damage:folder=>{for(const name of readdirSync(folder))if(name!=='projects')rmSync(join(folder,name),{recursive:true});}},
 {name:'complete',kind:'complete',damage:()=>{}},
 {name:'interrupted init',kind:'completable',damage:folder=>{rmSync(join(folder,'public.json'));}},
 {name:'private.json missing an identity',kind:'damaged',problem:/private\.json is not valid/,damage:folder=>{
  const keys=JSON.parse(readFileSync(join(folder,'private.json'),'utf8'));delete keys['runner:pilot-ci'];writeFileSync(join(folder,'private.json'),JSON.stringify(keys));}},
 {name:'empty audit.git with public.json missing',kind:'completable',damage:folder=>{rmSync(join(folder,'public.json'));rmSync(join(folder,'private.json'));emptyAudit(folder);}},
 {name:'invalid audit.git',kind:'damaged',problem:/audit\.git is not valid/,damage:folder=>{
  rmSync(join(folder,'audit.git'),{recursive:true});mkdirSync(join(folder,'audit.git','objects'),{recursive:true});writeFileSync(join(folder,'audit.git','objects','x'),'x');}},
 {name:'audit.git with refs but no public.json',kind:'damaged',problem:/public\.json is missing/,damage:(folder,source)=>{
  const sha=git(source,'rev-parse','HEAD');git(join(folder,'audit.git'),'fetch','--no-tags','-q',source,sha+':refs/pilot/candidates/'+sha);rmSync(join(folder,'public.json'));}},
 {name:'dangling public.json link',kind:'damaged',problem:/public\.json is a link to something that does not exist/,damage:folder=>{
  rmSync(join(folder,'public.json'));symlinkSync('nowhere.json',join(folder,'public.json'));}},
 {name:'unreadable public.json',kind:'damaged',problem:/public\.json cannot be read \(EACCES\)/,damage:folder=>chmodSync(join(folder,'public.json'),0),fix:folder=>chmodSync(join(folder,'public.json'),0o600)},
 {name:'unreadable private.json',kind:'damaged',problem:/private\.json cannot be read \(EACCES\)/,damage:folder=>chmodSync(join(folder,'private.json'),0),fix:folder=>chmodSync(join(folder,'private.json'),0o600)},
 {name:'broken refs in an empty-looking audit.git',kind:'damaged',problem:/audit\.git is not valid/,damage:folder=>{
  emptyAudit(folder);writeFileSync(join(folder,'audit.git','refs','heads','broken'),'not a ref\n');}},
 {name:'unreadable HEAD in audit.git',kind:'damaged',problem:/audit\.git cannot be read \(EACCES[^)]*HEAD/,damage:folder=>chmodSync(join(folder,'audit.git','HEAD'),0),fix:folder=>chmodSync(join(folder,'audit.git','HEAD'),0o600)},
 {name:'live link as mnmx-pilot',kind:'complete',damage:folder=>{
  rmSync(folder+'-real',{recursive:true,force:true});renameSync(folder,folder+'-real');symlinkSync(folder+'-real',folder);}},
 {name:'dangling link as mnmx-pilot',kind:'damaged',problem:/is a link to something that does not exist/,blocksChildren:true,damage:folder=>{
  rmSync(folder,{recursive:true});symlinkSync(folder+'-nowhere',folder);}},
 {name:'empty key in private.json',kind:'damaged',problem:/private\.json is not valid/,damage:folder=>{
  const keys=JSON.parse(readFileSync(join(folder,'private.json'),'utf8'));keys['runner:pilot-ci']='';writeFileSync(join(folder,'private.json'),JSON.stringify(keys));}},
 {name:'keys that do not match',kind:'damaged',problem:/public\.json does not match private\.json/,damage:folder=>{
  const other=mkdtempSync(join(tmpdir(),'mnmx-keys-'));try{execFileSync(process.execPath,[cli,'pilot','init',join(other,'state')]);cpSync(join(other,'state','public.json'),join(folder,'public.json'));}finally{rmSync(other,{recursive:true,force:true});}}},
];

/** Every file, link and folder under a path, with contents, so a refusal can be shown to change nothing. */
function snapshot(path: string): unknown {
 const entry=lstatSync(path,{throwIfNoEntry:false});
 if(!entry)return null;
 if(entry.isSymbolicLink())return ['link',readlinkSync(path)];
 if(entry.isDirectory())return readdirSync(path).sort().map(name=>[name,snapshot(join(path,name))]);
 try{return readFileSync(path,'base64');}catch{return 'unreadable';}
}

interface StateEnvironment{name:string,home:string,source:string,folder:string,child:boolean,parent:string,createArgs:()=>string[]}
function stateEnvironments(directory: string): StateEnvironment[] {
 const build=(root: string,linked: boolean)=>{
  mkdirSync(root);project(root);
  assert.equal(invoke(root,['init']).status,0);commit(root);
  const copy=join(root,'..','copy');
  git(root,'clone','-q',root,copy);
  const made=invoke(copy,['project','create','packages/new','--outcome','demo','--statement','New work is tracked.']);assert.equal(made.status,0,made.stderr);
  commit(copy);
  let home=copy;
  if(linked){git(copy,'worktree','add','-q','--detach',join(root,'..','linked'));home=join(root,'..','linked');}
  assert.equal(invoke(home,['init','--goals']).status,0);
  return {home,folder:join(copy,'.git','mnmx-pilot')};
 };
 let counter=0;
 const kid=()=>{counter++;return ['project','create','packages/kid'+counter,'--outcome','kid'+counter,'--statement','Kid '+counter+' is tracked.'];};
 const mk=(name: string)=>{const dir=join(directory,name);mkdirSync(dir);return join(dir,'original');};
 const clone=build(mk('clone'),false);
 const worktree=build(mk('worktree'),true);
 const odd=build(mk("a path with a space and it's apostrophe"),false);
 const base=build(mk('child'),false);
 const childHome=join(base.home,'packages','new');
 return [
  {name:'clone',home:clone.home,source:clone.home,folder:clone.folder,child:false,parent:clone.home,createArgs:kid},
  {name:'linked worktree',home:worktree.home,source:worktree.home,folder:worktree.folder,child:false,parent:worktree.home,createArgs:kid},
  {name:'path with a space and an apostrophe',home:odd.home,source:odd.home,folder:odd.folder,child:false,parent:odd.home,createArgs:kid},
  {name:'child',home:childHome,source:base.home,folder:childState(base.folder),child:true,parent:base.home,
   createArgs:()=>['project','create','packages/new','--outcome','demo','--statement','New work is tracked.']},
 ];
}

test('every folder state gives the expected answer for read, claim-next, init and a child, in every kind of checkout',{skip:rootUser&&'root can read any file'},()=>temporary(directory=>{
 for(const env of stateEnvironments(directory)){
  const pristine=join(directory,'pristine-'+basename(dirname(dirname(env.folder)))+(env.child?'-child':''));
  cpSync(env.folder,pristine,{recursive:true});
  const readArgs=env.child?['read','project.queue']:['read','demo'];
  const fresh=(row: StateRow)=>{rmSync(env.folder,{recursive:true,force:true});cpSync(pristine,env.folder,{recursive:true});row.damage(env.folder,env.source);};
  for(const row of stateRows){
   const label=env.name+' / '+row.name;
   const watched=()=>({folder:snapshot(env.folder),around:readdirSync(dirname(env.folder)).sort(),refs:git(env.home,'for-each-ref'),files:git(env.home,'status','--porcelain','-uall')});
   const refused=(result: ReturnType<typeof invoke>,expected: 'absent'|'damaged')=>{
    assert.notEqual(result.status,0,label+': '+result.stdout);
    const text=errorText(result);
    assert.ok(sentences(text)<=3,label+': '+text);
    assert.doesNotMatch(text,/remov|replac|delete|pilot (runs|replay)|COMMIT|<|>/i,label+': '+text);
    if(expected==='absent'){
     assert.match(text,/This checkout has no saved history here/,label);
     assert.match(text,/mnmx init --goals/,label);
    }else{
     assert.ok(text.includes(env.folder),label+': '+text);
     assert.match(text,row.problem!,label+': '+text);
     assert.match(text,/Saved decisions may still be there/,label);
     assert.match(text,/Restore those files from a backup or fix their permissions/,label);
     assert.doesNotMatch(text,/ENOENT|init/,label+': '+text);
    }
    return text;
   };
   // Read and claim-next: only a complete folder answers. A refusal changes nothing.
   for(const args of [readArgs,['claim-next','project.queue']]){
    fresh(row);const before=watched();
    const result=invoke(env.home,args);
    if(row.kind==='complete'){assert.equal(result.stderr,'',label+': '+result.stderr);assert.ok(JSON.parse(result.stdout),label);continue;}
    const text=refused(result,row.kind==='damaged'?'damaged':'absent');
    assert.deepEqual(watched(),before,label+' '+args.join(' '));
    if(args===readArgs){
     // Follow the printed advice exactly.
     if(row.kind==='damaged'){rmSync(env.folder,{recursive:true,force:true});cpSync(pristine,env.folder,{recursive:true});row.fix?.(env.folder);}
     else{const dir=advisedDirectory(text);assert.equal(realpathSync(dir),realpathSync(env.home),label);const started=invoke(dir,['init','--goals']);assert.equal(started.status,0,label+': '+started.stderr);}
     const again=invoke(env.home,args);assert.equal(again.status,0,label+': '+again.stderr);
    }
   }
   // Init finishes absent and unfinished folders and leaves complete ones alone. A damaged one is refused before anything is written.
   fresh(row);const beforeInit=watched();const privateBefore=row.name==='interrupted init'?readFileSync(join(env.folder,'private.json')):null;
   const started=invoke(env.home,['init','--goals']);
   if(row.kind==='damaged'){refused(started,'damaged');assert.deepEqual(watched(),beforeInit,label+' init');}
   else{
    assert.equal(started.status,0,label+': '+started.stderr);
    if(!env.child)assert.equal(JSON.parse(started.stdout).identity,row.kind==='complete'?'found':'created',label);
    if(row.name==='interrupted init')assert.deepEqual(readFileSync(join(env.folder,'private.json')),privateBefore,label+': existing keys are kept');
    assert.equal(invoke(env.home,readArgs).status,0,label);
   }
   // A child: damage in the root folder never stops a new child, and damage in the child's own folder stops the same project create.
   fresh(row);const beforeCreate=watched();
   const args=env.createArgs();
   const created=invoke(env.parent,args);
   if((env.child||row.blocksChildren)&&row.kind==='damaged'){refused(created,'damaged');assert.deepEqual(watched(),beforeCreate,label+' project create');
    rmSync(env.folder,{recursive:true,force:true});cpSync(pristine,env.folder,{recursive:true});row.fix?.(env.folder);
    const again=invoke(env.parent,args);assert.equal(again.status,0,label+': '+again.stderr);}
   else{
    assert.equal(created.status,0,label+': '+created.stderr);
    assert.equal('warning' in JSON.parse(created.stdout),!env.child&&row.kind==='damaged',label);
    if(!env.child&&row.kind==='damaged')assert.match(JSON.parse(created.stdout).warning,row.problem!,label);
   }
  }
 }
}));

test('pilot record writes only into complete saved history and otherwise names the folder and changes nothing',()=>temporary(directory=>{
 const sha=project(directory),state=join(directory,'pilot');
 assert.equal(invoke(directory,['pilot','init',state]).status,0);
 const empty=join(directory,'empty');mkdirSync(empty);
 rmSync(join(state,'public.json'));
 for(const folder of [empty,state,join(directory,'never made')]){
  const before={folder:snapshot(folder),refs:git(directory,'for-each-ref')};
  const result=invoke(directory,['pilot','record',folder,directory,sha,'run-pass','pass']);
  assert.equal(result.status,2,result.stdout);
  const text=errorText(result);
  assert.ok(text.startsWith('There is no complete saved history in '+folder+', so nothing was written. Record into a folder made by npx --no-install mnmx pilot init.'),text);
  assert.doesNotMatch(text,/ENOENT|remov|replac/i,text);
  assert.deepEqual({folder:snapshot(folder),refs:git(directory,'for-each-ref')},before,folder);
 }
}));

test('a damaged folder lists each problem with the file or repository, what is wrong and the error',{skip:rootUser&&'root can read any file'},async()=>{
 const {classifyState}=await import('./pilot.ts');
 const directory=mkdtempSync(join(tmpdir(),'mnmx-cli-'));
 try{
  const state=join(directory,'state');
  assert.equal(invoke(directory,['pilot','init',state]).status,0);
  rmSync(join(state,'audit.git'),{recursive:true});mkdirSync(join(state,'audit.git'));writeFileSync(join(state,'audit.git','x'),'x');
  chmodSync(join(state,'private.json'),0);
  rmSync(join(state,'public.json'));
  const found=classifyState(state);
  assert.equal(found.kind,'damaged');
  if(found.kind!=='damaged')return;
  assert.deepEqual(found.problems.map(p=>[p.name,p.what,p.error]),[
   ['audit.git','invalid','not a git repository'],['private.json','unreadable','EACCES'],['public.json','missing','ENOENT']]);
  assert.match(found.message,/audit\.git is not valid \(not a git repository\); private\.json cannot be read \(EACCES\); public\.json is missing\./);
  chmodSync(join(state,'private.json'),0o600);
 }finally{rmSync(directory,{recursive:true,force:true});}
});

test('init in a child carries on past a damaged root folder, and stops before writing when the child folder is damaged',{skip:rootUser&&'root can read any file'},()=>temporary(directory=>{
 const {copy,state}=cloneWithChild(directory);
 const child=join(copy,'packages','new'),folder=childState(state);
 // The root folder holds no identity yet, so make it damaged and leave the child with nothing.
 writeFileSync(join(state,'private.json'),'{}');
 const rootFiles=snapshot(state);
 rmSync(folder,{recursive:true});
 const started=invoke(child,['init','--goals']);assert.equal(started.status,0,started.stderr);
 const result=JSON.parse(started.stdout);
 assert.equal(result.identity,'damaged');
 assert.match(result.warning,/private\.json is not valid/);
 assert.equal(invoke(child,['read','project.queue']).status,0);
 assert.deepEqual((snapshot(state) as [string,unknown][]).filter(([name])=>name!=='projects'),(rootFiles as [string,unknown][]).filter(([name])=>name!=='projects'));
 // Now the child's own folder is damaged and the root is absent: nothing is written anywhere.
 rmSync(state,{recursive:true});
 mkdirSync(join(state,'projects'),{recursive:true});
 mkdirSync(folder,{recursive:true});writeFileSync(join(folder,'private.json'),'not json');
 const before=snapshot(state);
 const refused=invoke(child,['init','--goals']);assert.notEqual(refused.status,0);
 assert.match(errorText(refused),/private\.json is not valid/);
 assert.deepEqual(snapshot(state),before);
}));

test('claims land in the saved history, not in the project, when a hook sets GIT_DIR in a linked worktree',()=>temporary(directory=>{
 const root=join(directory,'original');mkdirSync(root);project(root);
 assert.equal(invoke(root,['init']).status,0);commit(root);
 const linked=join(directory,'linked');git(root,'worktree','add','-q','--detach',linked);
 assert.equal(invoke(linked,['init','--goals']).status,0);
 const refs=()=>git(root,'for-each-ref')+git(linked,'for-each-ref');
 const before=refs();
 const env={...process.env,GIT_DIR:git(linked,'rev-parse','--absolute-git-dir')};
 const first=invoke(linked,['claim-next','project.queue'],env);assert.equal(first.status,0,first.stderr);
 assert.equal(refs(),before);
 const second=invoke(linked,['claim-next','project.queue'],env);
 assert.ok(second.status!==0||JSON.parse(second.stdout).item.id!==JSON.parse(first.stdout).item.id,'the same work was claimed twice');
 assert.equal(refs(),before);
}));

test('replay and record accept an ordinary clone as the project',()=>temporary(directory=>{
 const origin=join(directory,'origin');mkdirSync(origin);const sha=project(origin);
 const clone=join(directory,'clone');git(directory,'clone','-q',origin,clone);
 const state=join(directory,'pilot'),audit=join(state,'audit.git');
 assert.equal(invoke(directory,['pilot','init',state]).status,0);
 const recorded=invoke(directory,['pilot','record',state,clone,sha,'run-1','pass']);assert.equal(recorded.status,0,recorded.stderr);
 const replay=invoke(directory,['pilot','replay',audit,join(state,'public.json'),'pilot.ci',sha,'run-1']);assert.equal(replay.status,0,replay.stderr);
 assert.equal(JSON.parse(replay.stdout).verdict,'pass');
}));

test('a second init between two reads does not make healthy history look damaged',async()=>{
 const {classifyState,refuseDamaged}=await import('./pilot.ts');
 const {ensurePilot}=await import('./pilot.ts');
 const directory=mkdtempSync(join(tmpdir(),'mnmx-cli-'));
 try{
  const state=join(directory,'state');
  assert.equal(classifyState(state).kind,'absent');
  let once=false;
  // The second init runs after audit.git was read and before the key files are read.
  const between=(name:string)=>{if(name==='audit.git'&&!once){once=true;ensurePilot(state);}};
  assert.equal(classifyState(state,between).kind,'damaged'); // One reading alone looks damaged.
  rmSync(state,{recursive:true});once=false;
  const found=(()=>{try{return refuseDamaged(state,between);}catch(error){return error;}})();
  assert.ok(once,'the second init ran during the first reading');
  assert.equal((found as {kind:string}).kind,'complete',String(found));
 }finally{rmSync(directory,{recursive:true,force:true});}
});

/** What the project's own repository holds: every ref, every HEAD and whether it is marked bare. */
function projectRepository(root: string,linked: string){
 const bare=spawnSync('git',['-C',root,'config','--local','--get','core.bare'],{encoding:'utf8'}).stdout.trim();
 return {refs:git(root,'for-each-ref'),head:git(root,'rev-parse','HEAD'),linkedHead:git(linked,'rev-parse','HEAD'),bare};
}

test('claim-next, submit and pilot record under GIT_DIR from a linked worktree leave the project repository unchanged',()=>temporary(directory=>{
 const root=join(directory,'original');mkdirSync(root);project(root);
 assert.equal(invoke(root,['init']).status,0);
 writeFileSync(join(root,'package.json'),JSON.stringify({scripts:{test:'node -e 0'}}));const sha=commit(root);
 const linked=join(directory,'linked');git(root,'worktree','add','-q','--detach',linked);
 assert.equal(invoke(linked,['init','--goals']).status,0);
 const env={...process.env,GIT_DIR:git(linked,'rev-parse','--absolute-git-dir')};
 const state=join(directory,'pilot');assert.equal(invoke(directory,['pilot','init',state]).status,0);
 const before=projectRepository(root,linked);
 const claim=invoke(linked,['claim-next','project.queue'],env);assert.equal(claim.status,0,claim.stderr);
 const submit=invoke(linked,['submit','demo'],env);assert.equal(submit.status,0,submit.stderr);
 const record=invoke(linked,['pilot','record',state,linked,sha,'run-1','pass'],env);assert.equal(record.status,0,record.stderr);
 assert.deepEqual(projectRepository(root,linked),before);
}));

test('replay and record accept an ordinary clone as the audit repository',()=>temporary(directory=>{
 const origin=join(directory,'origin');mkdirSync(origin);const sha=project(origin);
 const state=join(directory,'pilot'),audit=join(state,'audit.git');
 assert.equal(invoke(directory,['pilot','init',state]).status,0);
 const copy=join(directory,'audit-copy');git(directory,'clone','-q',audit,copy);
 rmSync(audit,{recursive:true});renameSync(copy,audit);
 const recorded=invoke(directory,['pilot','record',state,origin,sha,'run-1','pass']);assert.equal(recorded.status,0,recorded.stderr);
 const replay=invoke(directory,['pilot','replay',audit,join(state,'public.json'),'pilot.ci',sha,'run-1']);assert.equal(replay.status,0,replay.stderr);
 assert.equal(JSON.parse(replay.stdout).verdict,'pass');
}));

test('objects without refs are an empty history when private.json exists and are refused when it is missing',async()=>{
 const {classifyState}=await import('./pilot.ts');
 const directory=mkdtempSync(join(tmpdir(),'mnmx-cli-'));
 try{
  const origin=join(directory,'origin');mkdirSync(origin);const sha=project(origin);
  const state=join(directory,'pilot'),audit=join(state,'audit.git');
  assert.equal(invoke(directory,['pilot','init',state]).status,0);
  git(audit,'fetch','--no-tags','-q',origin,sha+':refs/pilot/candidates/'+sha);
  git(audit,'update-ref','-d','refs/pilot/candidates/'+sha);
  assert.equal(git(audit,'for-each-ref'),'');
  assert.equal(classifyState(state).kind,'complete');
  rmSync(join(state,'public.json'));
  assert.equal(classifyState(state).kind,'completable');
  rmSync(join(state,'private.json'));
  const answer=classifyState(state);
  assert.equal(answer.kind,'damaged');
  assert.match((answer as {message:string}).message,/audit\.git has objects but no refs/);
 }finally{rmSync(directory,{recursive:true,force:true});}
});

test('one broken ref among good ones makes the saved history damaged',async()=>{
 const {classifyState}=await import('./pilot.ts');
 const directory=mkdtempSync(join(tmpdir(),'mnmx-cli-'));
 try{
  const origin=join(directory,'origin');mkdirSync(origin);const sha=project(origin);
  const state=join(directory,'pilot'),audit=join(state,'audit.git');
  assert.equal(invoke(directory,['pilot','init',state]).status,0);
  git(audit,'fetch','--no-tags','-q',origin,sha+':refs/pilot/candidates/'+sha);
  assert.equal(classifyState(state).kind,'complete');
  mkdirSync(join(audit,'refs','zzz'));writeFileSync(join(audit,'refs','zzz','broken'),'not a hash\n');
  const answer=classifyState(state);
  assert.equal(answer.kind,'damaged');
  assert.match((answer as {message:string}).message,/audit\.git is not valid \(.*broken ref/);
 }finally{rmSync(directory,{recursive:true,force:true});}
});

test('GIT_TRACE output does not make a first init look damaged',()=>temporary(directory=>{
 project(directory);
 const first=invoke(directory,['init'],{...process.env,GIT_TRACE:'1'});assert.equal(first.status,0,first.stderr);
 const again=invoke(directory,['read','demo'],{...process.env,GIT_TRACE:'1'});assert.equal(again.status,0,again.stderr);
}));

test('a failed test copy gives the plain advice for check and submit when the project is a depth-1 clone',()=>temporary(directory=>{
 const original=join(directory,'original'),shallow=join(directory,'shallow');
 mkdirSync(original);project(original);
 assert.equal(invoke(original,['init']).status,0);commit(original);
 git(directory,'clone','-q','--depth','1','file://'+original,shallow);
 assert.equal(invoke(shallow,['init','--goals']).status,0);
 for(const command of ['check','submit']){
  const result=invoke(shallow,[command,'demo']);
  assert.notEqual(result.status,0,result.stdout);
  assert.match(errorText(result),/only part of its history/,command+': '+result.stderr);
 }
}));

test('saved history behind a .git file, as in a linked or separate Git folder, is accepted',()=>temporary(directory=>{
 project(directory);
 assert.equal(invoke(directory,['init']).status,0);
 const audit=join(directory,'.git','mnmx-pilot','audit.git'),real=join(directory,'real-history.git');
 renameSync(audit,real);mkdirSync(audit);
 writeFileSync(join(audit,'.git'),'gitdir: '+real+'\n');
 const read=invoke(directory,['read','demo']);
 assert.equal(read.status,0,read.stderr);
 assert.doesNotMatch(read.stderr,/ENOTDIR/);
}));

test('claims go into the saved history even when GIT_REFERENCE_BACKEND names the project',(t)=>temporary(directory=>{
 const root=join(directory,'original');mkdirSync(root);project(root);
 assert.equal(invoke(root,['init']).status,0);
 commit(root);
 const env={...process.env,GIT_REFERENCE_BACKEND:'files://'+join(root,'.git')};
 // A Git that knows the variable refuses a backend it cannot name; one that ignores it lists refs as usual.
 if(spawnSync('git',['-C',root,'for-each-ref'],{env:{...process.env,GIT_REFERENCE_BACKEND:'no-such-backend'}}).status===0) return t.skip('this Git does not know GIT_REFERENCE_BACKEND');
 assert.equal(spawnSync('git',['-C',root,'for-each-ref'],{env}).status,0,'this Git accepts the project as a reference backend');
 const before=git(root,'for-each-ref');
 const claim=invoke(root,['claim-next','project.queue'],env);assert.equal(claim.status,0,claim.stderr);
 assert.equal(git(root,'for-each-ref'),before,'the project refs are untouched');
 assert.match(git(join(root,'.git','mnmx-pilot','audit.git'),'for-each-ref'),/claim/);
}));

// A clone from a plain path copies files and hides the fault, so these use file:// the way a CI checkout does.
function shallowSetup(directory: string){
 const origin=join(directory,'origin');mkdirSync(origin);
 const first=project(origin);writeFileSync(join(origin,'a.txt'),'a');const second=commit(origin);writeFileSync(join(origin,'b.txt'),'b');const third=commit(origin);
 const state=join(directory,'pilot'),audit=join(state,'audit.git');
 assert.equal(invoke(directory,['pilot','init',state]).status,0);
 const earlier=invoke(directory,['pilot','record',state,origin,first,'run-1','pass']);assert.equal(earlier.status,0,earlier.stderr);
 const clone=(depth:number)=>{const to=join(directory,'clone'+depth);git(directory,'clone','-q','--depth',String(depth),'file://'+origin,to);return to;};
 const intact=(name:string)=>{
  const mirror=join(directory,name+'.git');
  git(directory,'clone','-q','--mirror','file://'+audit,mirror);
  const replay=invoke(directory,['pilot','replay',mirror,join(state,'public.json'),'pilot.ci',first,'run-1']);
  assert.equal(replay.status,0,replay.stderr);
 };
 return {origin,first,second,third,state,audit,clone,intact};
}

test('recording from a shallow clone is refused, saves nothing and keeps earlier decisions copyable',()=>temporary(directory=>{
 const s=shallowSetup(directory);
 const before=git(s.audit,'for-each-ref');
 for(const depth of [1,2]){
  const clone=s.clone(depth);
  const result=invoke(directory,['pilot','record',s.state,clone,s.third,'run-shallow','pass']);
  assert.notEqual(result.status,0,result.stdout);
  assert.match(result.stderr,/only part of its history[\s\S]*nothing was recorded[\s\S]*git fetch --unshallow[\s\S]*fetch-depth: 0/);
  assert.equal(git(s.audit,'for-each-ref'),before);
  s.intact('mirror'+depth);
 }
 git(join(directory,'clone1'),'fetch','-q','--unshallow');
 const fixed=invoke(directory,['pilot','record',s.state,join(directory,'clone1'),s.third,'run-shallow','pass']);
 assert.equal(fixed.status,0,fixed.stderr);
 s.intact('after');
}));

test('recording from a complete copy repairs a history an earlier version left without parents',()=>temporary(directory=>{
 const s=shallowSetup(directory);
 const shallow=s.clone(1);
 const fourth=(()=>{writeFileSync(join(s.origin,'c.txt'),'c');return commit(s.origin);})();
 for(const [name,target] of [['same',s.third],['later',fourth]] as const){
  const state=join(directory,'pilot-'+name),audit=join(state,'audit.git');
  assert.equal(invoke(directory,['pilot','init',state]).status,0);
  // The old way: Git exits 0 and makes no ref, but leaves the commit object without its parents.
  git(audit,'fetch','-q','--no-tags','file://'+shallow,s.third+':refs/pilot/candidates/'+s.third);
  git(audit,'update-ref','refs/pilot/candidates/'+s.third,s.third);
  assert.notEqual(spawnSync('git',['-C',audit,'rev-list','--quiet',s.third]).status,0,'the damage exists');
  const result=invoke(directory,['pilot','record',state,s.origin,target,'run-fix','pass']);
  assert.equal(result.status,0,result.stderr);
  assert.equal(spawnSync('git',['-C',audit,'rev-list','--quiet',target]).status,0);
  git(directory,'clone','-q','--mirror','file://'+audit,join(directory,'fixed-'+name+'.git'));
 }
}));

test('finishing a queue item in a shallow clone is refused, keeps the claim and works after unshallow',async()=>{
 const directory=mkdtempSync(join(tmpdir(),'mnmx-cli-'));
 try{
  const s=shallowSetup(directory);
  const {queueWriter}=await import('./pilot.ts');
  const {queueScope}=await import('./index.ts');
  const clone=s.clone(1);
  const writer=queueWriter(clone,s.third,[],s.state);
  const claim=await writer.engine.claimNext({goal:'project.queue',actor:writer.actor,why:'Review',items:[{id:'7',expects:'done'}]});
  assert.equal(claim.status,'claimed');
  const token=(claim as {token:string}).token;
  const report=join(directory,'report.json');
  writeFileSync(report,JSON.stringify({candidate:s.third,status:'implemented',item:{id:'7'}}));
  assert.equal(queueScope('7'),(claim as {scope:string}).scope);
  const evidence={report,status:'implemented',revision:s.third};
  await assert.rejects(writer.finish(queueScope('7'),token,evidence),/only part of its history[\s\S]*git fetch --unshallow/);
  git(clone,'fetch','-q','--unshallow');
  const done=await writer.finish(queueScope('7'),token,evidence);
  assert.equal(done.kind,'land');
  s.intact('queue');
 }finally{rmSync(directory,{recursive:true,force:true});}
});

test('submit from a complete project repairs a saved history damaged with plain Git commands',()=>temporary(directory=>{
 const origin=join(directory,'origin');mkdirSync(origin);project(origin);
 assert.equal(invoke(origin,['init']).status,0);
 writeFileSync(join(origin,'a.txt'),'a');const second=commit(origin);writeFileSync(join(origin,'package.json'),JSON.stringify({scripts:{test:'node -e 0'}}));const third=commit(origin);
 const shallow=join(directory,'shallow');git(directory,'clone','-q','--depth','1','file://'+origin,shallow);
 const audit=join(origin,'.git','mnmx-pilot','audit.git');
 git(audit,'fetch','-q','--no-tags','file://'+shallow,third+':refs/pilot/candidates/'+third);
 git(audit,'update-ref','refs/pilot/candidates/'+third,third);
 assert.notEqual(spawnSync('git',['-C',audit,'rev-list','--quiet',third]).status,0,'the damage exists');
 assert.ok(second);
 const result=invoke(origin,['submit','demo']);assert.equal(result.status,0,result.stdout+result.stderr);
 assert.equal(spawnSync('git',['-C',audit,'rev-list','--quiet',third]).status,0);
 git(directory,'clone','-q','--mirror','file://'+audit,join(directory,'mirror.git'));
}));

test('recording a merge of a branch that started at the missing parent repairs the saved history',()=>temporary(directory=>{
 const s=shallowSetup(directory);
 const shallow=s.clone(1);
 const audit=s.audit;
 git(audit,'fetch','-q','--no-tags','file://'+shallow,s.third+':refs/pilot/candidates/'+s.third);
 git(audit,'update-ref','refs/pilot/candidates/'+s.third,s.third);
 assert.notEqual(spawnSync('git',['-C',audit,'rev-list','--quiet',s.third]).status,0,'the damage exists');
 const main=git(s.origin,'rev-parse','--abbrev-ref','HEAD');
 git(s.origin,'checkout','-q','-b','side',s.second);
 writeFileSync(join(s.origin,'side.txt'),'s');const side=commit(s.origin);
 git(s.origin,'checkout','-q',main);
 git(s.origin,'-c','user.name=Pilot test','-c','user.email=test@example.invalid','merge','-q','--no-ff','-m','merge side','side');
 const merge=git(s.origin,'rev-parse','HEAD');
 assert.ok(side);
 const result=invoke(directory,['pilot','record',s.state,s.origin,merge,'run-merge','pass']);
 assert.equal(result.status,0,result.stderr);
 assert.equal(spawnSync('git',['-C',audit,'rev-list','--quiet',merge]).status,0);
 git(directory,'clone','-q','--mirror','file://'+audit,join(directory,'merged.git'));
}));

test('submit from a complete project of a merge of a branch that started at the missing parent repairs the saved history',()=>temporary(directory=>{
 const origin=join(directory,'origin');mkdirSync(origin);project(origin);
 assert.equal(invoke(origin,['init']).status,0);
 writeFileSync(join(origin,'a.txt'),'a');const second=commit(origin);writeFileSync(join(origin,'package.json'),JSON.stringify({scripts:{test:'node -e 0'}}));const third=commit(origin);
 const shallow=join(directory,'shallow');git(directory,'clone','-q','--depth','1','file://'+origin,shallow);
 const audit=join(origin,'.git','mnmx-pilot','audit.git');
 git(audit,'fetch','-q','--no-tags','file://'+shallow,third+':refs/pilot/candidates/'+third);
 git(audit,'update-ref','refs/pilot/candidates/'+third,third);
 assert.notEqual(spawnSync('git',['-C',audit,'rev-list','--quiet',third]).status,0,'the damage exists');
 const main=git(origin,'rev-parse','--abbrev-ref','HEAD');
 git(origin,'checkout','-q','-b','side',second);
 writeFileSync(join(origin,'side.txt'),'s');commit(origin);
 git(origin,'checkout','-q',main);
 git(origin,'-c','user.name=Pilot test','-c','user.email=test@example.invalid','merge','-q','--no-ff','-m','merge side','side');
 const merge=git(origin,'rev-parse','HEAD');
 const result=invoke(origin,['submit','demo']);assert.equal(result.status,0,result.stdout+result.stderr);
 assert.equal(spawnSync('git',['-C',audit,'rev-list','--quiet',merge]).status,0);
 git(directory,'clone','-q','--mirror','file://'+audit,join(directory,'mirror.git'));
}));

test('a missing source still gives Git\'s own error and leaves the saved history unchanged',()=>temporary(directory=>{
 const s=shallowSetup(directory);
 const before=git(s.audit,'for-each-ref');
 const result=invoke(directory,['pilot','record',s.state,join(directory,'missing'),s.third,'run-x','pass']);
 assert.notEqual(result.status,0);
 assert.match(errorText(result),/^git fetch failed: [\s\S]*does not appear to be a git repository/);
 assert.equal(git(s.audit,'for-each-ref'),before);
}));

test('when both fetches fail for different reasons, the message gives both and starts with the first',()=>temporary(directory=>{
 const s=shallowSetup(directory);
 // The saved history already holds the commit (without its parents) under another ref, so the plain fetch needs no objects.
 git(s.audit,'fetch','-q','--no-tags','file://'+s.clone(1),s.third+':refs/pilot/held');
 git(s.audit,'update-ref','refs/pilot/held',s.third);
 // A leftover lock file stops the plain fetch's ref update; a read-only object folder stops the second fetch writing objects.
 writeFileSync(join(s.audit,'refs','pilot','candidates',s.third+'.lock'),'');
 const folders=[join(s.audit,'objects'),join(s.audit,'objects','pack')];
 for(const folder of folders)chmodSync(folder,0o555);
 try{
  const result=invoke(directory,['pilot','record',s.state,s.origin,s.third,'run-lock','pass']);
  assert.notEqual(result.status,0);
  const text=errorText(result);
  assert.match(text,/^git fetch failed: [\s\S]*cannot lock ref[\s\S]*a second fetch also failed: [\s\S]*insufficient permission/);
 }finally{for(const folder of folders)chmodSync(folder,0o755);}
}));

/** A linked worktree whose pre-commit hook runs the command in `folder`; returns what the hook printed and its exit code. */
function hookRun(root: string,linked: string,folder: string,args: string[]){
 const out=join(root,'..','hook-out.txt');
 const script='#!/bin/sh\ncd "$HOOK_FOLDER" || exit 1\n"$HOOK_NODE" "$HOOK_CLI" "$@" >"$HOOK_OUT" 2>&1\necho "exit $?" >>"$HOOK_OUT"\n';
 const hook=join(git(root,'rev-parse','--path-format=absolute','--git-common-dir'),'hooks','pre-commit');
 mkdirSync(dirname(hook),{recursive:true});writeFileSync(hook,script.replace('"$@"',args.join(' ')),{mode:0o755});
 execFileSync('git',['-C',linked,'-c','user.name=Hook test','-c','user.email=test@example.invalid','commit','--allow-empty','-qm','hooked'],{env:{...process.env,HOOK_FOLDER:folder,HOOK_NODE:process.execPath,HOOK_CLI:cli,HOOK_OUT:out}});
 return readFileSync(out,'utf8');
}
function linkedChild(directory: string){
 const root=join(directory,'original');mkdirSync(root);project(root);
 assert.equal(invoke(root,['init']).status,0);commit(root);
 const linked=join(directory,'linked');git(root,'worktree','add','-q','--detach',linked);
 assert.equal(invoke(linked,['init','--goals']).status,0);
 const created=invoke(linked,['project','create','kid','--outcome','kid','--statement','Kid works.']);assert.equal(created.status,0,created.stderr);
 return {root,linked,child:join(linked,'kid')};
}

test('a pre-commit hook in a linked worktree claims in the child project, not the root project',()=>temporary(directory=>{
 const {root,linked,child}=linkedChild(directory);
 const first=invoke(child,['claim-next','project.queue']);assert.equal(first.status,0,first.stderr);
 assert.equal(JSON.parse(first.stdout).status,'claimed');
 const plain=invoke(child,['claim-next','project.queue']);
 const rootBefore=git(join(root,'.git','mnmx-pilot','audit.git'),'for-each-ref');
 const hooked=hookRun(root,linked,child,['claim-next','project.queue']);
 assert.equal(hooked,plain.stdout+'exit '+plain.status+'\n');
 assert.equal(git(join(root,'.git','mnmx-pilot','audit.git'),'for-each-ref'),rootBefore);
 assert.doesNotMatch(rootBefore,/claim/);
}));

test('a child made with project create works in a pre-commit hook of a linked worktree',()=>temporary(directory=>{
 const {root,linked,child}=linkedChild(directory);
 const hooked=hookRun(root,linked,child,['project','show']);
 assert.doesNotMatch(hooked,/strict ancestor/);
 assert.match(hooked,/exit 0\n$/);
}));

test('a submodule\'s pre-commit hook that runs in the host folder keeps the submodule\'s own history',()=>temporary(directory=>{
 const lib=join(directory,'lib');mkdirSync(lib);project(lib);
 const host=join(directory,'host');mkdirSync(host);project(host);
 execFileSync('git',['-C',host,'-c','protocol.file.allow=always','submodule','add','-q',lib,'lib']);
 commit(host);assert.equal(invoke(host,['init']).status,0);
 const sub=join(host,'lib'),subGit=git(sub,'rev-parse','--absolute-git-dir');
 assert.equal(invoke(sub,['init']).status,0);commit(sub);
 const hostAudit=join(host,'.git','mnmx-pilot','audit.git'),hostBefore=git(hostAudit,'for-each-ref');
 const out=join(directory,'hook-out.txt');
 writeFileSync(join(subGit,'hooks','pre-commit'),'#!/bin/sh\ncd "$HOOK_FOLDER" || exit 1\n"$HOOK_NODE" "$HOOK_CLI" claim-next project.queue >"$HOOK_OUT" 2>&1\necho "exit $?" >>"$HOOK_OUT"\n',{mode:0o755});
 execFileSync('git',['-C',sub,'-c','user.name=Hook test','-c','user.email=test@example.invalid','commit','--allow-empty','-qm','hooked'],{env:{...process.env,HOOK_FOLDER:host,HOOK_NODE:process.execPath,HOOK_CLI:cli,HOOK_OUT:out}});
 const hooked=readFileSync(out,'utf8');
 assert.match(hooked,/"status": ?"claimed"[\s\S]*exit 0\n$/,hooked);
 assert.match(git(join(subGit,'mnmx-pilot','audit.git'),'for-each-ref'),/claim/);
 assert.equal(git(hostAudit,'for-each-ref'),hostBefore);
}));

test('GIT_DIR with GIT_WORK_TREE is used as before',()=>temporary(directory=>{
 const home=join(directory,'home'),bare=join(directory,'dots.git');mkdirSync(home);
 git(directory,'init','-q','--bare',bare);
 const env={...process.env,GIT_DIR:bare,GIT_WORK_TREE:home};
 execFileSync('git',['add','--all'],{env,cwd:home});
 writeFileSync(join(home,'x'),'x');execFileSync('git',['add','x'],{env,cwd:home});
 execFileSync('git',['-c','user.name=a','-c','user.email=a@b.invalid','commit','-qm','c'],{env,cwd:home});
 const result=invoke(home,['init'],env);assert.equal(result.status,0,result.stderr);
 assert.ok(existsSync(join(bare,'mnmx-pilot')),'saved history is in the named Git folder');
}));
