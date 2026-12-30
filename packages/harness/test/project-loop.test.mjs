import test from 'node:test';
import assert from 'node:assert/strict';
import {execFile,execFileSync} from 'node:child_process';
import {existsSync,lstatSync,mkdirSync,mkdtempSync,readFileSync,readdirSync,realpathSync,renameSync,rmSync,symlinkSync,writeFileSync} from 'node:fs';
import {basename,join} from 'node:path';
import {tmpdir} from 'node:os';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {promisify} from 'node:util';

const cli = fileURLToPath(new URL('cli.js',import.meta.resolve('@mnmx/engine')));
const harness = fileURLToPath(new URL('../src/cli.mjs',import.meta.url));
const read = file => JSON.parse(readFileSync(file,'utf8'));
const run = promisify(execFile);
function fixture(t,{shallow=false}={}) {
  const root=mkdtempSync(join(tmpdir(),'mnmx-simultaneous-'));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  const project=join(root,'project');
  const origin=shallow ? join(root,'origin') : project;
  mkdirSync(origin);
  const commit=(...args)=>execFileSync('git',['-C',origin,'-c','user.name=test','-c','user.email=test@example.invalid',...args],{encoding:'utf8'}).trim();
  commit('init','-q');
  writeFileSync(join(origin,'README.md'),'Project promise');
  commit('add','README.md');
  commit('commit','-qm','base');
  if(shallow){
    writeFileSync(join(origin,'NOTES.md'),'More');
    commit('add','NOTES.md');
    commit('commit','-qm','second');
    execFileSync('git',['clone','-q','--depth','1','file://'+origin,project]);
  }
  const git=(...args)=>execFileSync('git',['-C',project,...args],{encoding:'utf8'}).trim();
  const invoke=(...args)=>run(process.execPath,[cli,...args],{cwd:project});
  execFileSync(process.execPath,[cli,'init'],{cwd:project});
  mkdirSync(join(project,'node_modules/@mnmx'),{recursive:true});
  symlinkSync(fileURLToPath(new URL('../',import.meta.url)),join(project,'node_modules/@mnmx/harness'),'dir');
  const adapter=join(root,'worker.mjs');
  writeFileSync(adapter,`
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
const request=JSON.parse(readFileSync(process.argv[2],'utf8'));
const focus=request.goal?.queueItem?.focus ?? request.focus ?? request.queueItem?.focus;
if(focus) {
  writeFileSync(join(process.argv[3],request.kind+'.focus'),focus);
  writeFileSync(join(process.argv[3],request.kind+'.goals'),JSON.stringify(request.projectGoals.map(g=>g.id)));
}
let response={requestHash:request.requestHash};
if(request.kind==='critique-review'){
  const id=request.goal.id;
  const marker=join(process.argv[3],id);
  writeFileSync(marker,request.workspace);
  const waitFor=process.env.WAIT_FOR==='peer' ? (id==='project.behavior'?'project.verification':'project.behavior') : process.env.WAIT_FOR;
  if(waitFor){
    for(let n=0;n<100 && !existsSync(join(process.argv[3],waitFor));n++)await new Promise(r=>setTimeout(r,50));
    if(!existsSync(join(process.argv[3],waitFor)))throw Error('Second worker never started');
  }
  Object.assign(response,{summary:'Missing example',gap:'Missing example',nextStep:'Write example',readyToPlan:true,evidence:[{path:'README.md',quote:'Project promise'}]});
} else if(request.kind==='critique-plan'){
  Object.assign(response,{summary:'Write example',plan:[{action:'Write example',goals:[request.reviews[0].goalId],rationale:'Example missing',verify:'Read example',tradeoff:null}],goalProposals:[]});
} else if(request.kind==='critique-implement'){
  writeFileSync(join(request.workspace,request.queueItem.id+'.txt'),'verified');
  Object.assign(response,{summary:'Wrote example',verified:true,verification:'Read example'});
  if(request.queueItem.hostCheck) Object.assign(response,{needsHostCheck:true,verification:'Requires native editor'});
} else throw Error('unexpected dispatch '+request.kind);
writeFileSync(request.responsePath,JSON.stringify(response));
`);
  const configPath=join(project,'mnmx/loop.json');
  const agent={type:'command',command:[process.execPath,adapter,'{request}',root]};
  writeFileSync(configPath,JSON.stringify({...read(configPath),agents:{builder:agent,reviewer:agent},maxRepairs:0}));
  return {root,project,origin,git,invoke,configPath};
}

test('parallel Codex selection compares all goals and can choose the second item before claiming',async t=>{
  const {root,project,invoke,configPath}=fixture(t);
  const earlier=join(project,'.git/mnmx-pilot/loops/run-earlier');
  mkdirSync(earlier,{recursive:true});
  writeFileSync(join(earlier,'owner.json'),JSON.stringify({started:new Date(Date.now()-10000).toISOString()}));
  writeFileSync(join(earlier,'result.json'),JSON.stringify({status:'blocked',turns:[{turn:1,item:{id:'project.behavior',goal:'project.behavior'},status:'blocked',retained:{tracked:1,untracked:0},worktree:project}]}));
  const executable=join(root,'selector.mjs');
  writeFileSync(executable,`#!/usr/bin/env node
import {readFileSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {dirname,join} from 'node:path';
const file=process.argv[process.argv.indexOf('--output-last-message')+1];
const request=join(dirname(file),'request.json');
const r=JSON.parse(readFileSync(request));
if(r.kind==='critique-select'){
  writeFileSync(file,JSON.stringify({requestHash:r.requestHash,item:r.options[1].id,
    limitingGoal:'project.verification',reason:'Both outcomes need a reproducible check',
    alternative:'Behavior alone leaves validation weak',regressionCheck:'Retest existing behavior',
    assessment:Object.fromEntries(r.projectGoals.map(g=>[g.id,'Evidence incomplete']))}));
}else {
  execFileSync(process.execPath,[${JSON.stringify(join(root,'worker.mjs'))},request,${JSON.stringify(root)}]);
  const answer=JSON.parse(readFileSync(file));
  if(r.goal && Object.keys(r.goal.acceptance).length) answer.criteria=Object.fromEntries(
    Object.keys(r.goal.acceptance).map(id=>[id,{demonstrated:null,unverified:'unknown',build:null,evidence:[]}]));
  writeFileSync(file,JSON.stringify(answer));
}
`,{mode:0o755});
  const config=read(configPath);
  config.claimPlans=false;
  config.agents.reviewer={type:'codex',executable};
  writeFileSync(configPath,JSON.stringify(config));
  const {turns:[turn]}=JSON.parse((await invoke('loop')).stdout);
  assert.equal(turn.selection.source,'model');
  assert.equal(read(join(turn.selection.dir,'request.json')).recovery[0].worktree,basename(project),'the selector gets no path');
  assert.equal(turn.item.goal,'project.verification');
  assert.equal(turn.item.projectTradeoff,undefined);
  assert.equal(read(join(turn.critique,'plan','request.json')).projectTradeoff.regressionCheck,'Retest existing behavior');
  const {turns:[next]}=JSON.parse((await invoke('loop')).stdout);
  assert.equal(next.item.goal,'project.behavior');
  assert.equal(next.selection,undefined);
});

test('a loop in a shallow clone stops before any agent request or claim, and works after unshallow',async t=>{
  const {root,project,git,invoke}=fixture(t,{shallow:true});
  assert.equal(git('rev-parse','--is-shallow-repository'),'true');
  const started=()=>['project.behavior','project.verification'].some(id=>existsSync(join(root,id)));
  await assert.rejects(invoke('loop'),error=>{
    assert.equal(error.code,2);
    assert.match(error.stderr,/only part of its history[\s\S]*git fetch --unshallow/);
    return true;
  });
  assert.equal(started(),false);
  const view=JSON.parse((await invoke('loop','--status')).stdout);
  assert.deepEqual(view.claims ?? [],[]);
  git('fetch','-q','--unshallow');
  assert.equal(JSON.parse((await invoke('loop')).stdout).turns[0].status,'implemented');
  assert.equal(started(),true);
});

// Guards present behaviour: it passes with and without the start-of-turn refusal.
test('guard: a shallow checkout whose parents are already saved still finishes its turn',async t=>{
  const {project,git,invoke}=fixture(t,{shallow:true});
  git('fetch','-q','--unshallow');
  assert.equal(JSON.parse((await invoke('loop')).stdout).turns[0].status,'implemented');
  // Cut the history off at the commit again; its parents were saved by the turn above.
  writeFileSync(join(project,'.git','shallow'),git('rev-parse','HEAD')+'\n');
  assert.equal(git('rev-parse','--is-shallow-repository'),'true');
  assert.equal(JSON.parse((await invoke('loop')).stdout).turns[0].status,'implemented');
});

test('review focus reaches all three stages without changing the claim',async t=>{
  const {root,invoke}=fixture(t);
  const focus='Check the missing example';
  const {turns:[turn]}=JSON.parse((await invoke('loop','--goal','project.behavior','--focus',focus)).stdout);
  assert.equal(turn.focus,focus);
  assert.equal(turn.item.focus,undefined);
  for(const stage of ['review','plan','implement']){
    assert.equal(readFileSync(join(root,'critique-'+stage+'.focus'),'utf8'),focus);
    const goals=read(join(root,'critique-'+stage+'.goals'));
    assert.ok(goals.includes('project.behavior') && goals.includes('project.verification'));
  }
});

test('an explicit native check request retains the patch without a redundant repair or a pass',async t=>{
  const {project,invoke,configPath}=fixture(t);
  writeFileSync(configPath,JSON.stringify({...read(configPath),maxRepairs:1}));
  await assert.rejects(invoke('loop','--goal','project.behavior','--host-check','Native editor'),error=>{
    const turn=JSON.parse(error.stdout).turns[0];
    assert.equal(turn.status,'blocked');
    assert.equal(turn.needsHostCheck,true);
    assert.equal(turn.attempts,1);
    assert.equal(turn.candidate,undefined);
    assert.ok(existsSync(join(turn.worktree,turn.changed[0])));
    assert.equal(existsSync(join(project,turn.changed[0])),false);
    return true;
  });
});

test('two initialized loops dispatch distinct items in parallel and publish verified local branches',async t=>{
  const {project,git,invoke}=fixture(t);
  const base=git('rev-parse','HEAD');
  writeFileSync(join(project,'README.md'),'Private uncommitted edits');
  const [a,b]=await Promise.all([
    run(process.execPath,[cli,'loop'],{cwd:project,env:{...process.env,WAIT_FOR:'peer'}}),
    run(process.execPath,[harness,'loop','--turns','1'],{cwd:project,env:{...process.env,WAIT_FOR:'peer'}})
  ]);
  const turns=[a,b].map(r=>JSON.parse(r.stdout).turns[0]);
  assert.equal(new Set(turns.map(turn=>turn.worktree)).size,2);
  for(const turn of turns){
    assert.equal(turn.status,'implemented');
    assert.equal(turn.base,base);
    assert.equal(git('show',turn.branch+':'+turn.item.id+'.txt'),'verified');
    assert.equal(existsSync(join(project,turn.item.id+'.txt')),false);
    assert.equal(lstatSync(turn.critique).isDirectory(),true);
  }
  assert.equal(git('rev-parse','HEAD'),base);
  assert.equal(readFileSync(join(project,'README.md'),'utf8'),'Private uncommitted edits');
  assert.equal(JSON.parse((await invoke('loop')).stdout).status,'empty');
  assert.equal(JSON.parse((await invoke('read','project.behavior')).stdout).goal.id,'project.behavior');
});

test('failed verification preserves the worktree and permits retry of the same stable item',async t=>{
  const {project,invoke,configPath}=fixture(t);
  const config=read(configPath);
  writeFileSync(configPath,JSON.stringify({...config,verifierEnv:{PACING_MODE:'live'},loopCheck:[process.execPath,'-e',"process.exit(process.env.PACING_MODE==='isolated'?0:1)"]}));
  let failed;
  try { await invoke('loop','--goal','project.behavior'); } catch(error){ failed=JSON.parse(error.stdout); }
  assert.equal(failed?.status,'blocked',JSON.stringify(failed));
  assert.equal(existsSync(join(failed.turns[0].worktree,'project.behavior.txt')),true);
  const envFile = join(project,'verifier-env.json');
  writeFileSync(envFile,JSON.stringify({PACING_MODE:'isolated'}));
  const rechecked = JSON.parse((await invoke('recheck',failed.run,'--env',envFile)).stdout);
  assert.equal(rechecked.status,'verified');
  assert.equal(rechecked.candidateDigest,failed.turns[0].receipt.candidateDigest);
  const latest = JSON.parse((await invoke('loop','--status')).stdout).runs.find(r=>r.run===failed.run);
  assert.equal(latest.status,'verified');
  assert.equal(latest.executionStatus,'blocked');
  writeFileSync(configPath,JSON.stringify(config));
  assert.equal(JSON.parse((await invoke('loop','--goal','project.behavior')).stdout).status,'completed');
  assert.equal(existsSync(join(project,'project.behavior.txt')),false);
});

test('ordered loops report the owner while one worker runs and enforce the configured order',async t=>{
  const {root,project,invoke,configPath}=fixture(t);
  writeFileSync(configPath,JSON.stringify({...read(configPath),queueMode:'ordered'}));
  const owner=run(process.execPath,[cli,'loop'],{cwd:project,env:{...process.env,WAIT_FOR:'continue'}});
  try {
    for(let n=0;n<100 && !existsSync(join(root,'project.behavior'));n++)await new Promise(r=>setTimeout(r,50));
    const status=JSON.parse((await invoke('loop','--status')).stdout);
    assert.equal(status.claims[0].item,'project.behavior');
    assert.equal(status.runs[0].status,'running');
    await assert.rejects(invoke('loop'), error=>error.code===1 && JSON.parse(error.stdout).status==='held');
    assert.equal(existsSync(join(root,'project.verification')),false);
  } finally {
    writeFileSync(join(root,'continue'),'continue');
    await owner;
  }
  assert.equal(JSON.parse((await invoke('loop')).stdout).turns[0].item.id,'project.verification');
});

test('one invocation runs both workers and waits for both candidate receipts',async t=>{
  const {project}=fixture(t);
  const {stdout}=await run(process.execPath,[cli,'loop','--workers','2'],{cwd:project,env:{...process.env,WAIT_FOR:'peer'}});
  const result=JSON.parse(stdout);
  assert.equal(result.status,'completed');
  assert.deepEqual(result.workers.map(w=>w.turns[0].item.id).sort(),['project.behavior','project.verification']);
  assert.ok(result.workers.every(w=>w.turns[0].candidate));
});

test('a restart waits for an orphaned reviewer and then reclaims its interrupted item', {skip:process.platform==='win32'}, async t=>{
  const {root,project,invoke}=fixture(t);
  const proc=execFile(process.execPath,[cli,'loop','--goal','project.behavior'],{cwd:project,env:{...process.env,WAIT_FOR:'continue'}});
  const exited=new Promise(resolve=>proc.once('exit',resolve));
  try {
    for(let n=0;n<120 && !existsSync(join(root,'project.behavior'));n++)await new Promise(r=>setTimeout(r,50));
    assert.ok(existsSync(join(root,'project.behavior')));
    proc.kill('SIGKILL');
    await exited;
    await assert.rejects(invoke('loop','--goal','project.behavior'),e=>e.code===1 && JSON.parse(e.stdout).status==='held');
    writeFileSync(join(root,'continue'),'continue');
    let result;
    for(let n=0;n<20 && !result;n++){
      try { result=JSON.parse((await invoke('loop','--goal','project.behavior')).stdout); }
      catch(error){ if(error.code!==1) throw error; await new Promise(r=>setTimeout(r,100)); }
    }
    assert.equal(result?.status,'completed');
    assert.equal(result.recovered[0].item,'project.behavior');
    assert.ok(existsSync(result.recovered[0].worktree));
  } finally {
    writeFileSync(join(root,'continue'),'continue');
    proc.kill();
  }
});

test('workers share startup recovery, take fresh items and resume scoped checks on retained candidates',async t=>{
  const {root,project,configPath,invoke}=fixture(t);
  const config=read(configPath);
  const log=join(root,'launches');
  const script=join(root,'check.mjs');
  writeFileSync(script,`
import {appendFileSync,existsSync} from 'node:fs';
const [mode,item,log]=process.argv.slice(2);
appendFileSync(log,mode+' '+item+'\\n');
if(mode==='editor'){console.error('editor aborted');process.exit(19);}
if(!existsSync('../'+item+'.txt'))throw Error('missing candidate fixture');
console.log('MNMX '+JSON.stringify({scope:mode,name:'check '+item,pass:true}));
`);
  const runner=(id,scopes,desktop,requires=[])=>({id,build:'v1',desktop,scopes,requires,cwd:'mnmx',
    command:['{node}',script,id,'{item}',log]});
  config.verification={runners:[runner('editor',['simulation','screenshot'],true),
    runner('simulation',['simulation'],false),runner('screenshot',['screenshot'],true,['display'])]};
  config.items=['a','b','c','d'].map((id,i)=>({id,goal:i%2?'project.verification':'project.behavior',
    expects:'Write '+id,evidence:i<2?['simulation','screenshot']:['simulation']}));
  writeFileSync(configPath,JSON.stringify(config));
  await assert.rejects(run(process.execPath,[cli,'loop','--workers','2','--turns','2'],{cwd:project,env:{...process.env,WAIT_FOR:'peer'}}),e=>{
    const result=JSON.parse(e.stdout);
    assert.equal(result.status,'pending');
    assert.deepEqual(result.workers.map(w=>w.turns.map(turn=>turn.status)),[['pending','implemented'],['pending','implemented']]);
    return true;
  });
  const pending=JSON.parse((await invoke('loop','--status')).stdout).pending;
  assert.deepEqual(pending.map(p=>p.item.id).sort(),['a','b']);
  assert.ok(pending.every(p=>p.candidate && p.evidence.remaining.join()==='screenshot'));
  assert.ok(pending.every(p=>p.evidence.checks.some(c=>c.assertions.some(a=>a.scope==='simulation' && a.pass))));
  const startup=pending.flatMap(p=>p.evidence.checks).find(c=>c.runner==='editor');
  assert.equal(startup.started,false);
  assert.equal(startup.exit.code,19);
  assert.match(startup.diagnostic,/editor aborted/);
  assert.equal(readFileSync(log,'utf8').match(/^editor /gm).length,1);
  config.verification.capabilities=['display'];
  writeFileSync(configPath,JSON.stringify(config));
  const resumed=JSON.parse((await invoke('loop','--workers','2')).stdout);
  assert.equal(resumed.status,'completed');
  assert.ok(resumed.workers.every(w=>pending.some(p=>p.candidate===w.turns[0].resumedFrom)));
  assert.ok(resumed.workers.every(w=>w.turns[0].summary==='Wrote example'));
  assert.deepEqual(JSON.parse((await invoke('loop','--status')).stdout).pending,[]);
  assert.equal(readFileSync(log,'utf8').match(/^editor /gm).length,1);
});

test('a saved turn uses a changed or newly registered project check and retains both histories',async t=>{
  for (const update of ['changed','added']) {
    const {root,project,git,invoke,configPath}=fixture(t);
    const commit=message=>git('-c','user.name=test','-c','user.email=test@example.invalid','commit','-qm',message);
    const config=read(configPath);
    delete config.loopCheck;
    config.items=[{id:'a',goal:'project.behavior',expects:'Add the example',evidence:['example','layout']}];
    const script=join(project,'verify.mjs');
    const first=join(project,'layout.mjs');
    const check=(name,scope)=>"console.log('MNMX '+JSON.stringify("+JSON.stringify({scope,name,pass:true})+"));\n";
    writeFileSync(first,check('old layout','layout'));
    const runner={id:'example',scopes:['example'],build:'one',requires:['display'],desktop:false,
      cwd:'mnmx',command:['{node}','../verify.mjs']};
    config.verification={runners:[{id:'layout',scopes:['layout'],desktop:false,build:'stable',command:['{node}','layout.mjs']}]};
    if (update==='changed') {
      writeFileSync(script,check('old check','example'));
      config.verification.runners.push(runner);
      git('add','verify.mjs');
    }
    writeFileSync(configPath,JSON.stringify(config));
    git('add','layout.mjs','mnmx/loop.json','mnmx/goals.json');
    commit('Initial checks');
    await assert.rejects(invoke('loop'),e=>JSON.parse(e.stdout).status==='pending');
    const [saved]=JSON.parse((await invoke('loop','--status')).stdout).pending;
    assert.deepEqual(saved.evidence.remaining,['example']);
    const reviewed=readFileSync(join(root,'project.behavior'),'utf8');
    if (update==='added') config.verification.runners.push(runner);
    runner.build='two';
    config.verification.capabilities=['display'];
    writeFileSync(configPath,JSON.stringify(config));
    writeFileSync(script,check('current check','example'));
    writeFileSync(first,check('current layout','layout'));
    writeFileSync(join(project,'independent.txt'),'separate edit\n');
    git('add','mnmx/loop.json','layout.mjs','verify.mjs','independent.txt');
    commit('Register current checks');
    const head=git('rev-parse','HEAD');
    writeFileSync(join(project,'independent.txt'),'kept local\n');
    const result=JSON.parse((await invoke('loop')).stdout);
    const [turn]=result.turns;
    assert.equal(turn.status,'implemented',turn.reason);
    assert.equal(turn.resumedFrom,saved.candidate);
    assert.deepEqual(turn.evidence.checks.map(c=>[c.build,c.assertions[0].name]),
      [['stable','current layout'],['two','current check']]);
    assert.equal(git('rev-parse','HEAD'),head);
    assert.equal(git('merge-base',head,turn.candidate),head);
    assert.equal(git('merge-base',saved.candidate,turn.candidate),saved.candidate);
    assert.equal(git('diff','--name-only',head,turn.candidate),'a.txt');
    assert.equal(readFileSync(join(project,'independent.txt'),'utf8'),'kept local\n');
    assert.equal(readFileSync(join(root,'project.behavior'),'utf8'),reviewed);
    assert.deepEqual(JSON.parse((await invoke('loop','--status')).stdout).pending,[]);
  }
});

test('a saved check sees committed programs and current controls across retries',async t=>{
  for (const change of ['split','registration','program','capability']) {
    const {project,configPath,git,invoke}=fixture(t);
    const commit=message=>git('-c','user.name=test','-c','user.email=test@example.invalid','commit','-qm',message);
    const config=read(configPath);
    delete config.loopCheck;
    config.items=[{id:'a',goal:'project.behavior',expects:'Add example',evidence:['text']}];
    const runner={id:'copy',desktop:false,build:'one',scopes:['text'],command:['{node}','verify.mjs'],requires:['ready']};
    config.verification={runners:[runner]};
    const save=()=>writeFileSync(configPath,JSON.stringify(config));
    const program=version=>writeFileSync(join(project,'verify.mjs'),[
      "import {readFileSync} from 'node:fs';",
      "const {runners:[runner],capabilities=[]}=JSON.parse(readFileSync('mnmx/loop.json','utf8')).verification;",
      "console.log('MNMX '+JSON.stringify({name:runner.build+' "+version+" '+capabilities.join(),scope:'text',pass:true}));"
    ].join('\n'));
    save();
    const programChanged=change==='split' || change==='program';
    program(programChanged?'old':'current');
    git('add','mnmx/loop.json','mnmx/goals.json','verify.mjs');
    commit('Original check');
    const wait=()=>assert.rejects(invoke('loop'),e=>JSON.parse(e.stdout).status==='pending');
    await wait();
    if (change==='registration' || change==='split') runner.build='two';
    if (change==='split') {
      save();
      git('add','mnmx/loop.json');
      commit('Register the new check');
      await wait();
    }
    if (programChanged) {
      program('current');
      git('add','verify.mjs');
      commit('Update the registered program');
    }
    config.verification.capabilities=['ready'];
    save();
    const [turn]=JSON.parse((await invoke('loop')).stdout).turns;
    assert.equal(turn.evidence.checks[0].assertions[0].name,runner.build+' current ready',change);
    assert.equal(turn.status,'implemented',turn.reason);
  }
});

test('a saved pass survives when the next machine enables or registers another check',async t=>{
  for (const registration of ['local','committed','existing']) {
    const {root,configPath,invoke,git}=fixture(t);
    const config=read(configPath);
    delete config.loopCheck;
    const script=join(root,'display.mjs');
    writeFileSync(script,"console.log('MNMX '+JSON.stringify({scope:process.argv[2],name:'passed',pass:true}));\n");
    const check=scope=>({id:scope,build:'one',desktop:false,scopes:[scope],requires:[scope],command:['{node}',script,scope]});
    config.items=[{id:'a',goal:'project.behavior',expects:'Add an example',evidence:['text','layout']}];
    config.verification={runners:[]};
    const save=()=>writeFileSync(configPath,JSON.stringify(config));
    const wait=()=>assert.rejects(invoke('loop'),e=>JSON.parse(e.stdout).status==='pending');
    save();
    await wait();
    config.verification.runners.push(check('layout'));
    if (registration==='existing') config.verification.runners.push(check('text'));
    config.verification.capabilities=['layout'];
    save();
    await wait();
    const [pending]=JSON.parse((await invoke('loop','--status')).stdout).pending;
    assert.deepEqual(pending.evidence.remaining,['text']);
    if (registration!=='existing') config.verification.runners.push(check('text'));
    config.verification.capabilities=['text'];
    save();
    if (registration==='committed') {
      git('add','mnmx/loop.json');
      git('-c','user.name=test','-c','user.email=test@example.invalid','commit','-qm','Register a text check');
    }
    const [turn]=JSON.parse((await invoke('loop')).stdout).turns;
    assert.equal(turn.status,'implemented',turn.reason);
    assert.deepEqual(turn.evidence.checks.map(c=>c.runner),['layout','text']);
    assert.equal(turn.evidence.checks[0].directory,pending.evidence.checks[0].directory);
  }
});

test('a competing edit stops a new check before it can close a saved turn',async t=>{
  const {root,project,git,invoke,configPath}=fixture(t);
  const commit=message=>git('-c','user.name=test','-c','user.email=test@example.invalid','commit','-qm',message);
  const config=read(configPath);
  delete config.loopCheck;
  config.items=[{id:'a',goal:'project.behavior',expects:'Add an example',evidence:['text']}];
  config.verification={runners:[]};
  writeFileSync(configPath,JSON.stringify(config));
  await assert.rejects(invoke('loop'),e=>JSON.parse(e.stdout).status==='pending');
  const status=async()=>JSON.parse((await invoke('loop','--status')).stdout);
  const [saved]=(await status()).pending;
  const log=join(root,'checked.txt');
  const adapter=join(root,'worker.mjs');
  writeFileSync(adapter,readFileSync(adapter,'utf8').replace("'verified');","'Retry');"));
  // The original settings are only in the saved snapshot. The registered
  // check and the competing example are new on the project branch.
  writeFileSync(join(project,'a.txt'),'separate example');
  writeFileSync(join(project,'verify.mjs'),[
    "import {appendFileSync,readFileSync} from 'node:fs';",
    "const text=readFileSync('a.txt','utf8');",
    "appendFileSync(process.argv[2],text+'\\n');",
    "console.log('MNMX '+JSON.stringify({scope:'text',name:'Retry',pass:text==='Retry'}));",
  ].join('\n'));
  config.verification.runners=[{id:'copy',build:'two',scopes:['text'],desktop:false,command:['{node}','verify.mjs',log]}];
  writeFileSync(configPath,JSON.stringify(config));
  git('add','mnmx/loop.json','verify.mjs','a.txt');
  commit('Add a check and an independent example');
  const head=git('rev-parse','HEAD');
  await assert.rejects(invoke('loop'),e=>{
    const [turn]=JSON.parse(e.stdout).turns;
    assert.equal(turn.status,'blocked');
    assert.match(turn.reason,/saved work.*updated project check/);
    return true;
  });
  assert.equal(git('rev-parse','HEAD'),head);
  assert.equal(readFileSync(join(project,'a.txt'),'utf8'),'separate example');
  assert.equal(git('show',saved.candidate+':a.txt'),'verified');
  assert.equal((await status()).pending[0].candidate,saved.candidate);
  assert.equal(existsSync(log),false);
  git('mv','a.txt','other.txt');
  commit('Keep the independent example separately');
  const [turn]=JSON.parse((await invoke('loop')).stdout).turns;
  assert.equal(turn.resumedFrom,saved.candidate);
  assert.equal(turn.status,'implemented',turn.reason);
  assert.equal(turn.reason,undefined);
  assert.equal(turn.evidence.checks.at(-1).status,'passed');
  assert.equal(git('show',turn.candidate+':a.txt'),'Retry');
  assert.equal(git('show',turn.candidate+':other.txt'),'separate example');
  assert.equal(readFileSync(log,'utf8'),'verified\nRetry\n');
  assert.deepEqual((await status()).pending,[]);
});

test('completion follows the claimed item through unrelated queue edits and retains changed assignments',async t=>{
  for (const relevant of [false,true]) {
    const {root,project,configPath}=fixture(t);
    const config=read(configPath);
    config.items=['claimed','other'].map(id=>({id,goal:'project.behavior',expects:id}));
    writeFileSync(configPath,JSON.stringify(config));
    const worker=run(process.execPath,[cli,'loop'],{cwd:project,env:{...process.env,WAIT_FOR:'continue'}});
    for(let n=0;n<100 && !existsSync(join(root,'project.behavior'));n++)await new Promise(r=>setTimeout(r,50));
    config.items.pop();
    if(relevant) config.items[0].expects='changed outcome';
    writeFileSync(configPath,JSON.stringify(config));
    writeFileSync(join(root,'continue'),'continue');
    if(relevant) await assert.rejects(worker,e=>{
      const report=JSON.parse(e.stdout);
      assert.equal(report.status,'pending');
      assert.ok(report.turns[0].candidate);
      return true;
    });
    else assert.equal(JSON.parse((await worker).stdout).status,'completed');
  }
});

function hierarchyFixture(t) {
  const {root,project,git,configPath} = fixture(t);
  const child = join(project,'web/app');
  const parentGoals = join(project,'mnmx/goals.json');
  const childGoals = [{id:'app.outcome',statement:'Visitors can complete the local workflow.',
    owner:'role:maintainer',nextReview:{on:'next review'},acceptance:{complete:'The child workflow completes.'}}];
  mkdirSync(join(child,'mnmx'),{recursive:true});
  mkdirSync(join(project,'web/sibling'),{recursive:true});
  writeFileSync(join(child,'README.md'),'Local workflow');
  writeFileSync(join(project,'web/sibling/README.md'),'Sibling baseline');
  git('add','web');
  git('-c','user.name=test','-c','user.email=test@example.invalid','commit','-qm','nested projects');
  writeFileSync(join(project,'web/sibling/README.md'),'Sibling private change');
  const setParent = text => {
    const goals = read(parentGoals);
    goals[0].statement = text;
    goals[1].measure = {demonstrated:true};
    goals[1].hold = {max:0};
    writeFileSync(parentGoals,JSON.stringify(goals));
  };
  setParent('Initial ancestor direction');
  writeFileSync(configPath,JSON.stringify({...read(configPath),outcome:'project.behavior'}));
  writeFileSync(join(child,'mnmx/goals.json'),JSON.stringify(childGoals));
  const adapter = join(root,'hierarchy-worker.mjs');
  writeFileSync(adapter,`
import assert from 'node:assert/strict';
import {existsSync,readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
const [requestPath,root] = process.argv.slice(2);
const request=JSON.parse(readFileSync(requestPath,'utf8'));
const [{project,goal:ancestor},{goal:policy}]=request.direction;
assert.equal(project,'.');
assert.equal(ancestor.id,'project.behavior');
assert.ok(ancestor.acceptance['ordinary-use']);
assert.ok(policy.acceptance.regression);
assert.equal(policy.hold.max,0);
assert.deepEqual(request.goals.map(g=>g.id),['app.outcome']);
assert.equal(request.projectOutcome.acceptance.complete,'The child workflow completes.');
assert.ok(request.projectOutcome.governedBy.includes('project.verification'));
const response={requestHash:request.requestHash};
if(request.kind==='critique-review'){
  assert.deepEqual(request.index.map(g=>g.id),['app.outcome']);
  assert.equal(request.goal.id,'app.outcome');
  assert.equal(existsSync(join(request.workspace,'web/sibling/README.md')),false);
  writeFileSync(join(root,'review-arrived'),ancestor.statement);
  if(process.env.HOLD_REVIEW){
    for(let i=0;i<100 && !existsSync(join(root,'release-review'));i++)await new Promise(r=>setTimeout(r,50));
    assert.ok(existsSync(join(root,'release-review')));
  }
  Object.assign(response,{summary:'Write local result',gap:'Local result incomplete',nextStep:'Write local result',
    readyToPlan:true,evidence:[{path:'README.md',quote:'Local workflow'}]});
}else if(request.kind==='critique-plan'){
  assert.deepEqual(request.reviews.map(r=>r.goalId),['app.outcome']);
  Object.assign(response,{summary:'Write local result',plan:[{action:'Write local result',goals:['app.outcome'],
    rationale:'Results should reflect direction',verify:'Read result',tradeoff:null}],goalProposals:[]});
}else if(request.kind==='critique-implement'){
  const file=join(request.workspace,'result.txt');
  const parentGoals=join(request.workspace,'../../mnmx/goals.json');
  assert.equal(JSON.parse(readFileSync(parentGoals,'utf8'))[0].statement,ancestor.statement);
  assert.equal(readFileSync(join(request.workspace,'../sibling/README.md'),'utf8'),'Sibling baseline');
  if(ancestor.statement==='Updated ancestor direction')assert.equal(readFileSync(file,'utf8'),'Initial ancestor direction');
  writeFileSync(file,ancestor.statement);
  if(process.env.EDIT_PARENT)writeFileSync(parentGoals,readFileSync(parentGoals,'utf8')+'\\n');
  Object.assign(response,{summary:'Wrote local result',verified:true,verification:'Read result'});
}else throw Error('Unexpected dispatch '+request.kind);
writeFileSync(request.responsePath,JSON.stringify(response));
`);
  const agent={type:'command',command:[process.execPath,adapter,'{request}',root]};
  writeFileSync(join(child,'mnmx/loop.json'),JSON.stringify({
    version:1,bundle:'.',parent:'../..',outcome:'app.outcome',agents:{builder:agent,reviewer:agent},maxRepairs:0,
  }));
  execFileSync(process.execPath,[cli,'init'],{cwd:child});
  const loop = (env={})=>run(process.execPath,[cli,'loop'],{cwd:child,env:{...process.env,...env}});
  return {child,configPath,git,loop,parentGoals,root,setParent};
}

test('child workers receive ancestor direction and revalidate a retained candidate after an uncommitted parent edit',async t=>{
  const {child,git,loop,root,setParent} = hierarchyFixture(t);
  let pending;
  const first = assert.rejects(loop({HOLD_REVIEW:'1'}),error=>{
    const report=JSON.parse(error.stdout);
    assert.equal(report.status,'pending');
    assert.equal(report.turns[0].revalidate,true);
    pending = report.turns[0];
    return true;
  });
  try {
    for(let i=0;i<100 && !existsSync(join(root,'review-arrived'));i++)await new Promise(r=>setTimeout(r,50));
    assert.equal(readFileSync(join(root,'review-arrived'),'utf8'),'Initial ancestor direction');
    setParent('Updated ancestor direction');
  } finally {
    writeFileSync(join(root,'release-review'),'continue');
    await first;
  }
  assert.equal(git('show',pending.candidate+':web/app/result.txt'),'Initial ancestor direction');
  assert.equal(JSON.parse(git('show',pending.candidate+':mnmx/goals.json'))[0].statement,'Initial ancestor direction');
  const result = JSON.parse((await loop()).stdout);
  assert.equal(result.status,'completed');
  const [turn] = result.turns;
  assert.equal(turn.status,'implemented');
  assert.equal(turn.item.goal,'app.outcome');
  assert.deepEqual(turn.reviewedGoals,['app.outcome']);
  // A subproject's worktree sits at the top of the checkout, not in the subproject.
  assert.equal(turn.worktree,join(git('rev-parse','--show-toplevel'),'.mnmx/worktrees',basename(turn.worktree)));
  assert.equal(git('merge-base',turn.candidate,pending.candidate),pending.candidate);
  assert.equal(git('show',turn.candidate+':web/app/result.txt'),'Updated ancestor direction');
  assert.equal(git('show',turn.candidate+':web/sibling/README.md'),'Sibling baseline');
  assert.equal(JSON.parse(git('show',turn.candidate+':mnmx/goals.json'))[0].statement,'Updated ancestor direction');
  assert.equal(existsSync(join(child,'result.txt')),false);
});

test('initialized child workers cannot include ancestor control edits in a published candidate',async t=>{
  const {loop,parentGoals} = hierarchyFixture(t);
  const initial = readFileSync(parentGoals,'utf8');
  await assert.rejects(loop({EDIT_PARENT:'1'}),error=>{
    const [turn] = JSON.parse(error.stdout).turns;
    assert.equal(turn.status,'blocked');
    assert.match(turn.reason,/Queue controls changed/);
    assert.equal(turn.candidate,undefined);
    return true;
  });
  assert.equal(readFileSync(parentGoals,'utf8'),initial);
});

test('an unrelated parent queue edit leaves a running child assignment valid',async t=>{
  const {configPath,git,loop,root} = hierarchyFixture(t);
  const running = loop({HOLD_REVIEW:'1'});
  let original;
  try {
    for(let i=0;i<100 && !existsSync(join(root,'review-arrived'));i++)await new Promise(r=>setTimeout(r,50));
    assert.equal(readFileSync(join(root,'review-arrived'),'utf8'),'Initial ancestor direction');
    original = read(configPath);
    writeFileSync(configPath,JSON.stringify({...original,items:[
      {id:'parent-only',goal:'project.verification',expects:'Review the parent verification workflow'},
    ]},null,2));
  } finally {
    writeFileSync(join(root,'release-review'),'continue');
    const result = await running;
    const report = JSON.parse(result.stdout);
    assert.equal(report.status,'completed');
    assert.equal(report.turns[0].status,'implemented');
    assert.deepEqual(JSON.parse(git('show',report.turns[0].candidate+':mnmx/loop.json')),original);
  }
});

test('desktop policy skips the editor and a reported assertion reaches the implementor for repair',async t=>{
  const {root,configPath,invoke}=fixture(t);
  const config=read(configPath);
  const adapter=join(root,'worker.mjs');
  writeFileSync(adapter,readFileSync(adapter,'utf8').replace("'verified');","request.previousFailure?.check?.evidence?.failure ?? 'bad');"));
  const script=join(root,'assert.mjs');
  writeFileSync(script,`
import {readFileSync} from 'node:fs';
const pass=readFileSync('a.txt','utf8')==='doorway offset 240 cm';
console.log('MNMX '+JSON.stringify({name:'doorway',scope:'simulation',pass,diagnostic:'doorway offset 240 cm'}));
process.exitCode=pass?0:1;
`);
  config.maxRepairs=1;
  config.items=[{id:'a',goal:'project.behavior',expects:'Fix doorway',evidence:['simulation','controller']}];
  config.verification={desktop:false,runners:[
    {id:'editor',desktop:true,build:'v1',command:[process.execPath,'-e','process.exit(1)'],scopes:['simulation']},
    {id:'sim',desktop:false,build:'v1',command:[process.execPath,script],scopes:['simulation']},
    {id:'pad',desktop:false,build:'v1',command:[process.execPath,script],scopes:['controller'],requires:['gamepad']}
  ]};
  writeFileSync(configPath,JSON.stringify(config));
  await assert.rejects(invoke('loop'),e=>{
    const [turn]=JSON.parse(e.stdout).turns;
    assert.equal(turn.status,'pending',turn.reason);
    assert.equal(turn.attempts,2);
    assert.deepEqual(turn.evidence.remaining,['controller']);
    assert.deepEqual(turn.evidence.checks.map(c=>c.runner),['sim']);
    const failed=read(join(turn.critique,'implementation','verification-failure.json')).check.evidence.checks[0];
    assert.deepEqual([failed.started,failed.exit.code,failed.status],[true,1,'assertion-failed']);
    return true;
  });
  await assert.rejects(invoke('loop'),e=>JSON.parse(e.stdout).turns.length===0);
});

test('a queue item can carry a missing capture forward and still run its registered check', async t => {
  const {configPath,invoke} = fixture(t);
  const config = read(configPath);
  const adapter = config.agents.reviewer.command[1];
  const script = readFileSync(adapter,'utf8').replace("summary:'Missing example'", "assessments:[{claim:'Archive eligibility',status:'unknown',basis:'Archive unavailable',evidence:[]}],summary:'Missing example'");
  writeFileSync(adapter,script.replace("summary:'Write example',plan:[{action:'Write example',goals:[request.reviews[0].goalId],rationale:'Example missing',verify:'Read example',tradeoff:null}],goalProposals:[]",
    "summary:'Archive unavailable',plan:[],goalProposals:[],acquire:{source:'Original archive',start:'2026-12-01',end:'2026-12-02',allowance:0}"));
  const item = {id:'archive',goal:'project.behavior',expects:'Review the archive'};
  const settings = {...config,claimPlans:true,loopCheck:[process.execPath,'-e','process.exit(0)']};
  writeFileSync(configPath,JSON.stringify({...settings,items:[item]}));
  await assert.rejects(invoke('loop','--turns','1'), error => {
    assert.equal(error.code,2);
    const blocked = JSON.parse(error.stdout).turns[0];
    assert.equal(blocked.status,'blocked');
    assert.equal(blocked.receipt.status,'awaiting-capture');
    return true;
  });
  writeFileSync(configPath,JSON.stringify({...settings,items:[{...item,capturePolicy:'follow-up'}]}));
  const complete = JSON.parse((await invoke('loop','--turns','1')).stdout).turns[0];
  assert.equal(complete.status,'no-action');
  assert.equal(complete.receipt.independentTest.exitCode,0);
  assert.equal(complete.receipt.claims[0].status,'unknown');
  assert.equal(complete.receipt.evidenceFollowUps[0].acquire.source,'Original archive');
  assert.equal(existsSync(join(complete.critique,'capture-request.json')),false);
});

test('a follow-up queue item dispatches a mixed plan, retains the capture as follow-up and runs its registered check', async t => {
  const {configPath,invoke} = fixture(t);
  const config = read(configPath);
  const adapter = config.agents.reviewer.command[1];
  writeFileSync(adapter,readFileSync(adapter,'utf8')
    .replace("summary:'Missing example'", "assessments:[{claim:'Archive eligibility',status:'unknown',basis:'Archive unavailable',evidence:[]}],summary:'Missing example'")
    .replace("tradeoff:null}],goalProposals:[]",
    "tradeoff:null,contract:'Setup',claim:'Documented',evidenceIds:['source:README.md']}],goalProposals:[],acquire:{source:'Original archive',start:'2026-12-01',end:'2026-12-02',allowance:0}"));
  const settings = {...config,claimPlans:true,loopCheck:[process.execPath,'-e','process.exit(0)']};
  writeFileSync(configPath,JSON.stringify({...settings,items:[{id:'archive',goal:'project.behavior',expects:'Review the archive',capturePolicy:'follow-up'}]}));
  const complete = JSON.parse((await invoke('loop','--turns','1')).stdout).turns[0];
  assert.equal(complete.status,'implemented');
  assert.equal(complete.receipt.independentTest.exitCode,0);
  assert.equal(complete.receipt.evidenceFollowUps[0].reason,'Evidence remains unverified');
  assert.equal(complete.receipt.evidenceFollowUps[0].acquire.source,'Original archive');
  assert.equal(existsSync(join(complete.critique,'capture-request.json')),false);
});

test('a follow-up capture never exempts plan actions from the reviewed material gaps', async t => {
  const {configPath,invoke} = fixture(t);
  const config = read(configPath);
  const adapter = config.agents.reviewer.command[1];
  writeFileSync(adapter,readFileSync(adapter,'utf8')
    .replace("gap:'Missing example',nextStep:'Write example'","gap:null,nextStep:null")
    .replace("summary:'Missing example'", "assessments:[{claim:'Archive eligibility',status:'unknown',basis:'Archive unavailable',evidence:[]}],summary:'Missing example'")
    .replace("tradeoff:null}],goalProposals:[]",
      "tradeoff:null,contract:'Setup',claim:'Documented',evidenceIds:['source:README.md']}],goalProposals:[],acquire:{source:'Original archive',start:'2026-12-01',end:'2026-12-02',allowance:0}"));
  const settings = {...config,claimPlans:true,loopCheck:[process.execPath,'-e','process.exit(0)']};
  writeFileSync(configPath,JSON.stringify({...settings,items:[{id:'archive',goal:'project.behavior',expects:'Review the archive',capturePolicy:'follow-up'}]}));
  await assert.rejects(invoke('loop','--turns','1'), error => {
    const [turn] = JSON.parse(error.stdout).turns;
    assert.equal(turn.status,'blocked');
    assert.match(turn.reason,/Plan actions must address reviewed material gaps/);
    return true;
  });
});

test('a required capture still refuses a mixed plan before any action', async t => {
  const {configPath,invoke} = fixture(t);
  const config = read(configPath);
  const adapter = config.agents.reviewer.command[1];
  writeFileSync(adapter,readFileSync(adapter,'utf8')
    .replace("summary:'Missing example'", "assessments:[{claim:'Archive eligibility',status:'unknown',basis:'Archive unavailable',evidence:[]}],summary:'Missing example'")
    .replace("tradeoff:null}],goalProposals:[]",
    "tradeoff:null,contract:'Setup',claim:'Documented',evidenceIds:['source:README.md']}],goalProposals:[],acquire:{source:'Original archive',start:'2026-12-01',end:'2026-12-02',allowance:0}"));
  const settings = {...config,claimPlans:true,loopCheck:[process.execPath,'-e','process.exit(0)']};
  writeFileSync(configPath,JSON.stringify({...settings,items:[{id:'archive',goal:'project.behavior',expects:'Review the archive'}]}));
  await assert.rejects(invoke('loop','--turns','1'), error => {
    const [turn] = JSON.parse(error.stdout).turns;
    assert.equal(turn.status,'blocked');
    assert.match(turn.reason,/Acquire evidence before dispatching actions/);
    assert.equal(turn.changed,undefined);
    return true;
  });
});

test('parallel queue favors a fresh item across base changes and leaves explicit claims available',async t=>{
  const {project,invoke}=fixture(t);
  for(const base of ['before','after']){
    const run=join(project,'.git/mnmx-pilot/loops/run-'+base);
    mkdirSync(run,{recursive:true});
    writeFileSync(join(run,'owner.json'),JSON.stringify({started:new Date(Date.now()-10000).toISOString()}));
    const turns=[{turn:1,item:{id:'project.behavior',goal:'project.behavior'},status:'blocked',base}];
    writeFileSync(join(run,'result.json'),JSON.stringify({status:'blocked',turns}));
  }
  const status=JSON.parse((await invoke('loop','--status')).stdout);
  assert.equal(status.recovery[0].defer,true);
  const {turns:[fresh]}=JSON.parse((await invoke('loop')).stdout);
  assert.equal(fresh.item.goal,'project.verification');
  assert.equal(fresh.selection.source,'recovery');
  const {turns:[retry]}=JSON.parse((await invoke('loop','--goal','project.behavior')).stdout);
  assert.equal(retry.item.goal,'project.behavior');
  assert.deepEqual(JSON.parse((await invoke('loop','--status')).stdout).recovery,[]);
});

test('failed implementation leaves discoverable unstaged work without publishing its contents',async t=>{
  const {root,invoke}=fixture(t);
  const file=join(root,'worker.mjs');
  writeFileSync(file,readFileSync(file,'utf8').replace(
    "Object.assign(response,{summary:'Wrote example'", "throw Error('interrupted'); Object.assign(response,{summary:'Wrote example'"));
  await invoke('loop','--goal','project.behavior').catch(()=>{});
  const status=JSON.parse((await invoke('loop','--status')).stdout);
  const turn=status.runs[0].turns[0];
  assert.equal(turn.status,'blocked');
  assert.ok(turn.retained.untracked>0);
  assert.equal(status.recovery[0].action,'inspect worktree');
  assert.equal(status.recovery[0].worktree,turn.worktree);
  assert.equal(turn.retained.patch,undefined,'Git asks before it removes this one');
  assert.equal(existsSync(join(turn.worktree,'project.behavior.txt')),true);
  assert.equal(turn.candidate,undefined);
});

// Two commits above the saved history, then a checkout cut off at the newest one.
function newUpstream(project,git) {
  for(const name of ['UP1.md','UP2.md']){
    writeFileSync(join(project,name),name);
    git('add',name);
    git('-c','user.name=t','-c','user.email=t@example.invalid','commit','-qm',name);
  }
  writeFileSync(join(project,'.git','shallow'),git('rev-parse','HEAD')+'\n');
  assert.equal(git('rev-parse','--is-shallow-repository'),'true');
}

test('a shallow checkout with nothing to do reports an empty queue, also with two workers',async t=>{
  const {project,git,invoke}=fixture(t,{shallow:true});
  git('fetch','-q','--unshallow');
  await invoke('loop');
  await invoke('loop');
  newUpstream(project,git);
  const empty=await invoke('loop');
  assert.equal(JSON.parse(empty.stdout).status,'empty');
  assert.equal(JSON.parse((await invoke('loop','--workers','2')).stdout).status,'empty');
});

test('a retained candidate from a full clone is finished in a shallow clone without an agent request',async t=>{
  const {root,project,git,invoke,configPath}=fixture(t,{shallow:true});
  git('fetch','-q','--unshallow');
  const config=read(configPath);
  const script=join(root,'check.mjs');
  writeFileSync(script,`console.log('MNMX '+JSON.stringify({scope:process.argv[2],name:'check',pass:true}));\n`);
  const runner=(id,scopes,requires=[])=>({id,build:'v1',desktop:false,scopes,requires,cwd:'mnmx',command:['{node}',script,id]});
  config.verification={runners:[runner('simulation',['simulation']),runner('screenshot',['screenshot'],['display'])]};
  config.items=[{id:'a',goal:'project.behavior',expects:'Write a',evidence:['simulation','screenshot']}];
  writeFileSync(configPath,JSON.stringify(config));
  await assert.rejects(invoke('loop'),e=>JSON.parse(e.stdout).status==='pending');
  const [saved]=JSON.parse((await invoke('loop','--status')).stdout).pending;
  newUpstream(project,git);
  const failing=join(root,'fail.mjs');
  writeFileSync(failing,'process.exit(1);\n');
  const dead={type:'command',command:[process.execPath,failing]};
  config.agents={builder:dead,reviewer:dead};
  config.verification.capabilities=['display'];
  writeFileSync(configPath,JSON.stringify(config));
  const report=JSON.parse((await invoke('loop')).stdout);
  assert.equal(report.status,'completed');
  assert.equal(report.turns[0].resumedFrom,saved.candidate);
});

test('a refusal on a later turn keeps the finished turns and the reason, and --status shows it',async t=>{
  const {project,git,invoke}=fixture(t,{shallow:true});
  git('fetch','-q','--unshallow');
  await invoke('loop');
  newUpstream(project,git);
  await assert.rejects(invoke('loop','--turns','2'),error=>{
    assert.equal(error.code,2);
    assert.match(error.stderr,/only part of its history/);
    const report=JSON.parse(error.stdout);
    assert.equal(report.status,'blocked');
    assert.match(report.reason,/only part of its history/);
    assert.deepEqual(report.turns,[]);
    assert.ok(existsSync(join(report.run,'result.json')));
    return true;
  });
  const refused=JSON.parse((await invoke('loop','--status')).stdout).runs.find(r=>r.reason);
  assert.equal(refused.status,'blocked');
  assert.match(refused.reason,/only part of its history/);
});

test('a head that turns shallow during turn 1 still reports turn 1 and the reason',async t=>{
  const {root,project,git,invoke,configPath}=fixture(t,{shallow:true});
  git('fetch','-q','--unshallow');
  const config=read(configPath);
  const cut=join(root,'cut.mjs');
  const [node,adapter,...rest]=config.agents.builder.command;
  // Before its first answer the worker adds two commits and cuts the history off at the newest one.
  writeFileSync(cut,`import {execFileSync} from 'node:child_process';import {existsSync,writeFileSync} from 'node:fs';
const done=${JSON.stringify(join(root,'cut.done'))};
if(!existsSync(done)){
  writeFileSync(done,'1');
  const git=(...a)=>execFileSync('git',['-C',${JSON.stringify(project)},'-c','user.name=t','-c','user.email=t@example.invalid',...a],{encoding:'utf8'}).trim();
  for(const n of ['UP1.md','UP2.md']){writeFileSync(${JSON.stringify(project)}+'/'+n,n);git('add',n);git('commit','-qm',n);}
  writeFileSync(${JSON.stringify(join(project,'.git','shallow'))},git('rev-parse','HEAD')+'\\n');
}
execFileSync(process.execPath,[${JSON.stringify(adapter)},...process.argv.slice(2)],{stdio:'inherit'});
`);
  config.agents.builder={type:'command',command:[node,cut,...rest]};
  writeFileSync(configPath,JSON.stringify(config));
  await assert.rejects(invoke('loop','--turns','2'),error=>{
    assert.equal(error.code,2);
    assert.match(error.stderr,/only part of its history/);
    const report=JSON.parse(error.stdout);
    assert.equal(report.status,'blocked');
    assert.match(report.reason,/only part of its history/);
    assert.deepEqual(report.turns.map(turn=>turn.status),['implemented']);
    assert.ok(existsSync(join(report.run,'result.json')));
    return true;
  });
});

// A Git hook hands its programs the user's own index. These tests run the loop from real hooks.
function hookWork(t,kind) {
  const f=fixture(t);
  const {root,project}=f;
  const probe=join(root,'probe.mjs');
  writeFileSync(probe,`
import {writeFileSync} from 'node:fs';
import {join} from 'node:path';
const request=JSON.parse((await import('node:fs')).readFileSync(process.argv[2],'utf8'));
writeFileSync(join(process.argv[3],'index-seen-'+request.kind),process.env.GIT_INDEX_FILE ?? 'none');
await import('./worker.mjs');
`);
  const prepare=(dir,link=true)=>{
    if(link){
      mkdirSync(join(dir,'node_modules/@mnmx'),{recursive:true});
      symlinkSync(fileURLToPath(new URL('../',import.meta.url)),join(dir,'node_modules/@mnmx/harness'),'dir');
    }
    const config=join(dir,'mnmx/loop.json');
    const agent={type:'command',command:[process.execPath,probe,'{request}',root]};
    writeFileSync(config,JSON.stringify({...read(config),agents:{builder:agent,reviewer:agent},maxRepairs:0}));
  };
  const sh=(dir,...args)=>execFileSync('git',['-C',dir,'-c','user.name=user','-c','user.email=user@example.invalid',...args],{encoding:'utf8'}).trim();
  let work=project;
  if(kind==='main'){
    writeFileSync(join(project,'user.txt'),'base');
    writeFileSync(join(project,'trigger.txt'),'base');
    sh(project,'add','user.txt','trigger.txt');sh(project,'commit','-qm','files');
  } else if(kind==='linked'){
    writeFileSync(join(project,'user.txt'),'base');
    writeFileSync(join(project,'trigger.txt'),'base');
    sh(project,'add','user.txt','trigger.txt');sh(project,'commit','-qm','files');
    work=join(root,'linked');
    sh(project,'worktree','add','-q','--detach',work);
    execFileSync(process.execPath,[cli,'init'],{cwd:work});
    prepare(work);
  } else {
    const lib=join(root,'lib');
    mkdirSync(lib);sh(lib,'init','-q');
    writeFileSync(join(lib,'README.md'),'Project promise');
    writeFileSync(join(lib,'user.txt'),'base');
    writeFileSync(join(lib,'trigger.txt'),'base');
    sh(lib,'add','--all');sh(lib,'commit','-qm','lib');
    sh(project,'-c','protocol.file.allow=always','submodule','add','-q',lib,'lib');
    work=join(project,'lib');
    execFileSync(process.execPath,[cli,'init'],{cwd:work});
    prepare(work);
  }
  if(kind==='main')prepare(project,false);
  const git=(...args)=>sh(work,...args);
  const hooks=join(execFileSync('git',['-C',work,'rev-parse','--path-format=absolute','--git-path','hooks'],{encoding:'utf8'}).trim());
  mkdirSync(hooks,{recursive:true});
  // The guard file makes the hook run the loop once; the loop's own commits fire the hook again.
  // The hook runs the loop in its own folder, or in `folder` when the hook changes there first.
  const install=(name,runner,{folder,extra=[]}={})=>{
    const command=runner==='harness' ? [process.execPath,harness,'loop','--turns','1',...extra] : [process.execPath,cli,'loop',...extra];
    const enter=folder ? `cd "${folder}" || exit 1\n` : '';
    writeFileSync(join(hooks,name),`#!/bin/sh\n[ -e "${root}/hook-ran" ] && exit 0\ntouch "${root}/hook-ran"\n${enter}${command.map(c=>`"${c}"`).join(' ')} > "${root}/loop.out" 2> "${root}/loop.err"\n`,{mode:0o755});
  };
  const loop=()=>({out:existsSync(join(root,'loop.out')) ? readFileSync(join(root,'loop.out'),'utf8') : '',err:existsSync(join(root,'loop.err')) ? readFileSync(join(root,'loop.err'),'utf8') : ''});
  return {...f,work,git,install,loop};
}

for(const [kind,runner] of [['linked','mnmx'],['submodule','mnmx'],['linked','harness']]){
  test(`a loop started by a post-commit hook in a ${kind} leaves your staged file and next commit alone (${runner})`,async t=>{
    const {work,git,install,loop}=hookWork(t,kind);
    install('post-commit',runner);
    writeFileSync(join(work,'user.txt'),'staged');git('add','user.txt');
    writeFileSync(join(work,'user.txt'),'working');
    writeFileSync(join(work,'trigger.txt'),'changed');
    git('commit','-qm','trigger','--','trigger.txt');
    const result=loop();
    assert.equal(JSON.parse(result.out).turns[0].status,'implemented',result.err);
    assert.equal(git('show',':user.txt'),'staged');
    assert.equal(readFileSync(join(work,'user.txt'),'utf8'),'working');
    assert.match(git('status','--porcelain','--','user.txt','trigger.txt'),/^MM user\.txt$/);
    git('commit','-qm','next');
    assert.equal(git('show','--name-only','--format=','HEAD'),'user.txt');
    assert.equal(git('show','HEAD:user.txt'),'staged');
  });
}

test('a loop started by a pre-commit hook in a linked worktree leaves the commit being made as the user made it',async t=>{
  const {work,git,install,loop}=hookWork(t,'linked');
  install('pre-commit','mnmx');
  writeFileSync(join(work,'user.txt'),'edited');
  git('commit','-qam','user edit');
  const result=loop();
  assert.equal(JSON.parse(result.out).turns[0].status,'implemented',result.err);
  assert.equal(git('show','--name-only','--format=','HEAD'),'user.txt');
  assert.equal(git('show','HEAD:user.txt'),'edited');
});

// A hook whose loop runs in another checkout must not touch the user's index or branch.
const noLoopCommits=git=>assert.doesNotMatch(git('log','--format=%an%n%s','HEAD'),/^mnmx$|Snapshot mnmx loop configuration/m);
const userFilesOnly=(git,names,content)=>{
  git('commit','-qm','next');
  assert.equal(git('show','--name-only','--format=','HEAD'),names);
  assert.equal(git('show','HEAD:user.txt'),content);
};

for(const [hook,extra] of [['post-commit',[]],['post-commit',['--workers','2']]]){
  test(`a loop that a ${hook} hook starts in the main checkout leaves the linked worktree's staged file alone${extra.length?' with two workers':''}`,async t=>{
    const {project,work,git,install,loop}=hookWork(t,'linked');
    install(hook,'mnmx',{folder:project,extra});
    writeFileSync(join(work,'user.txt'),'staged');git('add','user.txt');
    writeFileSync(join(work,'user.txt'),'working');
    writeFileSync(join(work,'trigger.txt'),'changed');
    git('commit','-qm','trigger','--','trigger.txt');
    const result=loop();
    assert.equal(JSON.parse(result.out).turns?.[0]?.status ?? JSON.parse(result.out).workers[0].turns[0].status,'implemented',result.err);
    assert.equal(git('show',':user.txt'),'staged');
    assert.match(git('status','--porcelain','--','user.txt','trigger.txt'),/^MM user\.txt$/);
    noLoopCommits(git);
    userFilesOnly(git,'user.txt','staged');
  });
}

test('a loop that a pre-commit hook starts in the main checkout leaves the commit being made as the user made it',async t=>{
  const {project,work,git,install,loop}=hookWork(t,'linked');
  install('pre-commit','mnmx',{folder:project});
  writeFileSync(join(work,'user.txt'),'edited');
  git('commit','-qam','user edit');
  const result=loop();
  assert.equal(JSON.parse(result.out).turns[0].status,'implemented',result.err);
  noLoopCommits(git);
  assert.equal(git('show','--name-only','--format=','HEAD'),'user.txt');
  assert.equal(git('show','HEAD:user.txt'),'edited');
});

test('a loop started under --git-dir and --work-tree leaves the staged file alone',async t=>{
  const {root,project,git,install,loop}=hookWork(t,'main');
  install('post-commit','mnmx');
  writeFileSync(join(project,'user.txt'),'staged');git('add','user.txt');
  writeFileSync(join(project,'user.txt'),'working');
  writeFileSync(join(project,'trigger.txt'),'changed');
  execFileSync('git',['--git-dir='+join(project,'.git'),'--work-tree='+project,'-c','user.name=user','-c','user.email=user@example.invalid','commit','-qm','trigger','--','trigger.txt'],{cwd:root});
  const result=loop();
  assert.equal(JSON.parse(result.out).turns[0].status,'implemented',result.err);
  assert.equal(git('show',':user.txt'),'staged');
  assert.match(git('status','--porcelain','--','user.txt','trigger.txt'),/^MM user\.txt$/);
  noLoopCommits(git);
  userFilesOnly(git,'user.txt','staged');
});

test('a loop that a submodule hook starts in the host project leaves the submodule alone',async t=>{
  const {project,work,git,install,loop}=hookWork(t,'submodule');
  install('post-commit','mnmx',{folder:project});
  writeFileSync(join(work,'user.txt'),'staged');git('add','user.txt');
  writeFileSync(join(work,'user.txt'),'working');
  writeFileSync(join(work,'trigger.txt'),'changed');
  git('commit','-qm','trigger','--','trigger.txt');
  const result=loop();
  assert.equal(JSON.parse(result.out).turns[0].status,'implemented',result.err);
  assert.equal(git('show',':user.txt'),'staged');
  assert.match(git('status','--porcelain','--','user.txt','trigger.txt'),/^MM user\.txt$/);
  noLoopCommits(git);
  userFilesOnly(git,'user.txt','staged');
});

test('a loop that finds Git pointed at the user\'s own checkout ends blocked and changes nothing of the user\'s',async t=>{
  const {root,project,git}=hookWork(t,'main');
  writeFileSync(join(project,'user.txt'),'staged');git('add','user.txt');
  writeFileSync(join(project,'user.txt'),'working');
  const head=git('rev-parse','HEAD'),branches=git('branch','--list'),files=git('ls-files').split('\n').map(f=>[f,readFileSync(join(project,f),'utf8')]);
  // A stand-in git that cannot find a repository of its own, so the repair of the environment cannot apply.
  const real=execFileSync('which',['git'],{encoding:'utf8'}).trim();
  const shim=join(root,'shim');mkdirSync(shim);
  writeFileSync(join(shim,'git'),`#!/bin/sh\nif [ -z "$GIT_DIR" ]; then case "$*" in *--show-toplevel*) exit 128;; esac; fi\nexec "${real}" "$@"\n`,{mode:0o755});
  const env={...process.env,PATH:shim+':'+process.env.PATH,GIT_DIR:join(project,'.git'),GIT_WORK_TREE:project};
  const {stdout}=await run(process.execPath,[harness,'loop','--turns','1'],{cwd:project,env}).catch(e=>e);
  const report=JSON.parse(stdout);
  assert.equal(report.status,'blocked');
  assert.match(report.turns[0].reason,/Unset GIT_DIR and GIT_WORK_TREE/);
  assert.equal(git('rev-parse','HEAD'),head);
  assert.equal(git('show',':user.txt'),'staged');
  assert.deepEqual(files.map(([f])=>[f,readFileSync(join(project,f),'utf8')]),files);
  assert.equal(git('branch','--list'),branches);
  noLoopCommits(git);
});

test('a loop started under git --glob-pathspecs commits its turn',async t=>{
  const {project,git,install,loop}=hookWork(t,'main');
  install('post-commit','mnmx');
  writeFileSync(join(project,'trigger.txt'),'changed');
  execFileSync('git',['--glob-pathspecs','-C',project,'-c','user.name=user','-c','user.email=user@example.invalid','commit','-qam','trigger'],{encoding:'utf8'});
  const result=loop();
  assert.equal(JSON.parse(result.out).turns[0].status,'implemented',result.err);
  const {branch}=JSON.parse(result.out).turns[0];
  assert.equal(git('log','--format=%an','-1',branch),'mnmx');
});

test('a loop whose Git is redirected by a relative GIT_DIR and an absolute GIT_WORK_TREE stops at the guard and cleans up',async t=>{
  const {root,project,git}=hookWork(t,'main');
  const branches=git('branch','--list'),trees=git('worktree','list');
  const real=execFileSync('which',['git'],{encoding:'utf8'}).trim();
  const shim=join(root,'shim');mkdirSync(shim);
  writeFileSync(join(shim,'git'),`#!/bin/sh\nif [ -z "$GIT_DIR" ]; then case "$*" in *--show-toplevel*) exit 128;; esac; fi\nexec "${real}" "$@"\n`,{mode:0o755});
  const env={...process.env,PATH:shim+':'+process.env.PATH,GIT_DIR:'.git',GIT_WORK_TREE:project};
  const {stdout}=await run(process.execPath,[harness,'loop','--turns','1'],{cwd:project,env}).catch(e=>e);
  const report=JSON.parse(stdout);
  assert.equal(report.status,'blocked');
  assert.match(report.turns[0].reason,/Unset GIT_DIR and GIT_WORK_TREE/);
  assert.match(report.turns[0].reason,/git init/);
  assert.doesNotMatch(report.turns[0].reason,/no files to critique/);
  assert.equal(git('branch','--list'),branches);
  assert.equal(git('worktree','list'),trees);
});

test('a turn that changes more than a megabyte of file paths still commits',async t=>{
  const {root,project,git,configPath}=fixture(t);
  const wrapper=join(root,'many.mjs');
  writeFileSync(wrapper,`
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
const request=JSON.parse(readFileSync(process.argv[2],'utf8'));
if(request.kind==='critique-implement'){
  const dir=join(request.workspace,'a'.repeat(250),'b'.repeat(250),'c'.repeat(250));
  mkdirSync(dir,{recursive:true});
  for(let n=0;n<1500;n++)writeFileSync(join(dir,'f'.repeat(100)+n),'x');
}
await import('./worker.mjs');
`);
  const agent={type:'command',command:[process.execPath,wrapper,'{request}',root]};
  writeFileSync(configPath,JSON.stringify({...read(configPath),agents:{builder:agent,reviewer:agent},maxRepairs:0}));
  const {stdout}=await run(process.execPath,[cli,'loop','--turns','1'],{cwd:project,maxBuffer:1<<28}).catch(e=>e);
  const turn=JSON.parse(stdout).turns[0];
  assert.equal(turn.status,'implemented',turn.reason);
  assert.ok(turn.changed.length>=1500);
  // The files are on the loop's branch, not in the user's checkout.
  const committed=execFileSync('git',['-C',project,'diff','--name-only',turn.base,turn.branch,'--','a*'],{encoding:'utf8',maxBuffer:1<<28}).trim().split('\n');
  assert.equal(committed.length,1500);
  assert.equal(git('ls-files','--','a*'),'');
});

test('a loop started by a post-commit hook in a main checkout completes',async t=>{
  const {work,git,install,loop}=hookWork(t,'main');
  install('post-commit','mnmx');
  writeFileSync(join(work,'trigger.txt'),'changed');
  git('commit','-qam','trigger');
  const result=loop();
  assert.equal(JSON.parse(result.out).turns[0].status,'implemented',result.err);
});

test('the agent does not see the index of the caller',async t=>{
  const {root,project,invoke}=hookWork(t,'main');
  const env={...process.env,GIT_INDEX_FILE:'.git/index'};
  const {stdout}=await run(process.execPath,[cli,'loop'],{cwd:project,env});
  assert.equal(JSON.parse(stdout).turns[0].status,'implemented');
  const seen=['critique-review','critique-plan','critique-implement'].map(kind=>readFileSync(join(root,'index-seen-'+kind),'utf8'));
  assert.deepEqual(seen,['none','none','none']);
  assert.ok(invoke);
});

test('the loop commits as mnmx at the present time even when the caller sets another author',async t=>{
  const {project,git}=hookWork(t,'main');
  const before=Math.floor(Date.now()/1000);
  const env={...process.env,GIT_AUTHOR_NAME:'hook',GIT_AUTHOR_EMAIL:'hook@example.invalid',GIT_AUTHOR_DATE:'2001-01-01T00:00:00Z',
    GIT_COMMITTER_NAME:'hook',GIT_COMMITTER_EMAIL:'hook@example.invalid',GIT_COMMITTER_DATE:'2001-01-01T00:00:00Z'};
  const {stdout}=await run(process.execPath,[cli,'loop'],{cwd:project,env});
  const turn=JSON.parse(stdout).turns[0];
  const lines=git('log','--format=%an|%ae|%cn|%ce|%at',turn.base+'..'+turn.branch).split('\n');
  assert.ok(lines.length>0);
  for(const line of lines){
    const [an,ae,cn,ce,at]=line.split('|');
    assert.deepEqual([an,ae,cn,ce],['mnmx','loop@mnmx.invalid','mnmx','loop@mnmx.invalid']);
    assert.ok(Number(at)>=before-5);
  }
});

test('projectLoopStatus and projectLoop drop the index of the caller from the process',async t=>{
  const {project}=hookWork(t,'main');
  const {projectLoopStatus}=await import('../src/project-loop.mjs');
  const saved=process.env.GIT_INDEX_FILE;
  t.after(()=>{if(saved===undefined)delete process.env.GIT_INDEX_FILE;else process.env.GIT_INDEX_FILE=saved;});
  process.env.GIT_INDEX_FILE='.git/index';
  await projectLoopStatus(project);
  assert.equal(process.env.GIT_INDEX_FILE,undefined);
});

test('a hook that prints more than one megabyte does not turn a finished loop into a blocked one',async t=>{
  const {work,git}=hookWork(t,'main');
  // The loop's own commits run this hook; its output is longer than the default buffer of a child process.
  writeFileSync(join(work,'.git/hooks/pre-commit'),'#!/bin/sh\nhead -c 1500000 /dev/zero | tr "\\0" x\n',{mode:0o755});
  const {stdout}=await run(process.execPath,[cli,'loop'],{cwd:work});
  assert.equal(JSON.parse(stdout).turns[0].status,'implemented');
  assert.ok(git('rev-parse','HEAD'));
});

const macOnly = {skip:process.platform==='darwin' ? false : 'The file system rules these two tests cover exist on macOS only'};

test('a loop in a project subfolder with a decomposed accent commits its control files once and its branch merges',macOnly,async t=>{
  const {project,git,configPath}=fixture(t);
  const dir=join(project,'cafe\u0301');
  mkdirSync(dir);
  // The fake reviewer cites README.md in the project folder.
  writeFileSync(join(dir,'README.md'),'Project promise');
  execFileSync(process.execPath,[cli,'init'],{cwd:dir});
  writeFileSync(join(dir,'mnmx/loop.json'),JSON.stringify({...read(join(dir,'mnmx/loop.json')),agents:read(configPath).agents,maxRepairs:0}));
  git('add','--','.');
  git('-c','user.name=user','-c','user.email=user@example.invalid','commit','-qm','subfolder');
  const {stdout}=await run(process.execPath,[cli,'loop','--turns','1'],{cwd:dir}).catch(e=>e);
  const turn=JSON.parse(stdout).turns[0];
  assert.equal(turn.status,'implemented',turn.reason);
  // The branch adds the worker's file and no control file, and it merges into the user's checkout.
  const added=git('diff','--name-only',turn.base,turn.branch).split('\n').filter(Boolean);
  assert.equal(added.length,1,added.join('\n'));
  assert.doesNotMatch(added[0],/mnmx\//);
  git('-c','user.name=user','-c','user.email=user@example.invalid','merge','--no-edit',turn.branch);
});

test('a loop in a linked worktree completes after the main folder was renamed in upper and lower case',macOnly,async t=>{
  const {root,project,work,loop}=hookWork(t,'linked');
  renameSync(project,join(root,'PROJECT'));
  const {stdout,stderr}=await run(process.execPath,[cli,'loop','--turns','1'],{cwd:work}).catch(e=>e);
  assert.equal(JSON.parse(stdout).turns[0].status,'implemented',stderr+loop().err);
});

const firstTurn=async(invoke,...args)=>JSON.parse((await invoke('loop',...args)).stdout).turns[0];
const commitAll=(git,message)=>{git('add','--all');git('-c','user.name=t','-c','user.email=t@example.invalid','commit','-qm',message);};

test('worktrees stay below the checkout, outside .git, and out of Git and of the reviewed files',async t=>{
  const {project,git,invoke}=fixture(t);
  // This project has committed the records of an earlier loop.
  mkdirSync(join(project,'.mnmx/loops'),{recursive:true});
  writeFileSync(join(project,'.mnmx/loops/old.json'),'{}');
  writeFileSync(join(project,'.gitignore'),'node_modules\n');
  commitAll(git,'project');
  const {run:record,turns:[turn]}=JSON.parse((await invoke('loop')).stdout);
  assert.equal(turn.status,'implemented');
  const top=realpathSync(project),name=basename(record)+'-1';
  assert.equal(turn.worktree,join(top,'.mnmx/worktrees',name));
  assert.equal(turn.branch,'mnmx/'+name);
  assert.ok(record.startsWith(join(top,'.git/mnmx-pilot/loops/')));
  assert.equal(git('status','--porcelain','--untracked-files=all'),'');
  git('add','--all');
  assert.equal(git('diff','--cached','--name-only'),'');
  assert.deepEqual(read(join(turn.critique,'artifacts.json')).filter(a=>a.path.includes('.mnmx')),[]);
  // git clean removes the folder's own .gitignore and keeps the worktree.
  git('clean','-fdxq');
  assert.ok(existsSync(join(turn.worktree,'README.md')));
  assert.equal(git('status','--porcelain','--untracked-files=all'),'');
  mkdirSync(join(project,'node_modules'),{recursive:true});
  // Node still finds what the project installed.
  writeFileSync(join(project,'node_modules/shared.js'),'');
  assert.equal(createRequire(join(turn.worktree,'x.js')).resolve('shared'),join(top,'node_modules/shared.js'));
});

test('a loop in a linked worktree, and one inside a loop worktree, keep theirs in the checkout they start from',async t=>{
  const {root,project,work}=hookWork(t,'linked');
  const start=async cwd=>JSON.parse((await run(process.execPath,[cli,'loop'],{cwd})).stdout).turns[0];
  const outer=await start(work);
  assert.ok(outer.worktree.startsWith(join(realpathSync(work),'.mnmx/worktrees/run-')));
  const inner=await start(outer.worktree);
  assert.deepEqual([outer.status,inner.status],['implemented','implemented']);
  assert.notEqual(inner.item.id,outer.item.id);
  assert.ok(inner.worktree.startsWith(join(outer.worktree,'.mnmx/worktrees/run-')));
  assert.equal(execFileSync('git',['-C',outer.worktree,'status','--porcelain'],{encoding:'utf8'}),'');
  assert.equal(existsSync(join(project,'.mnmx')),false);
  assert.ok(existsSync(join(root,'linked')));
});

test('unfinished edits outlive the linked checkout that holds their worktree',async t=>{
  const {root,project,git}=fixture(t);
  writeFileSync(join(project,'.gitignore'),'node_modules\n*.secret\n');
  writeFileSync(join(project,'old.txt'),'old');
  commitAll(git,'project');
  const file=join(root,'worker.mjs'),worker=readFileSync(file,'utf8');
  const stop=change=>writeFileSync(file,worker.replace("Object.assign(response,{summary:'Wrote example'",change+"; throw Error('interrupted'); Object.assign(response,{summary:'Wrote example'"));
  stop(`const {rmSync}=await import('node:fs'); const at=name=>join(request.workspace,name);
    writeFileSync(at('README.md'),'Edited'); writeFileSync(at('new file.bin'),Buffer.from([0,255,10,13,0])); writeFileSync(at('key.secret'),'hidden'); rmSync(at('old.txt'))`);
  const linked=join(root,'linked');
  const checkout=()=>{ git('worktree','add','-q','--detach',linked); symlinkSync(join(project,'node_modules'),join(linked,'node_modules'),'dir'); };
  checkout();
  const blocked=async()=>{
    // The copy has to be right whatever the person's settings for git diff are.
    const env={...process.env,GIT_CONFIG_COUNT:'2',GIT_CONFIG_KEY_0:'diff.noprefix',GIT_CONFIG_VALUE_0:'true',GIT_CONFIG_KEY_1:'color.ui',GIT_CONFIG_VALUE_1:'always'};
    const {stdout,stderr}=await run(process.execPath,['--import','data:text/javascript,process.stderr.isTTY=true',cli,'loop','--goal','project.behavior'],{cwd:linked,env}).catch(error=>error);
    return {turn:JSON.parse(stdout).turns[0],stderr};
  };
  const {turn,stderr}=await blocked();
  const {patch}=turn.retained;
  assert.match(turn.reason,/interrupted/);
  assert.ok(patch.startsWith(realpathSync(join(project,'.git'))),patch);
  assert.ok(stderr.includes('Next: Any unfinished edits are in '+turn.worktree+'. '),stderr);
  const bringBack=text=>{
    const commands=/To bring the edits back, run (git switch .*) and then (git apply .*) at the top of a checkout\./.exec(text);
    assert.ok(commands,text);
    for (const command of commands.slice(1)) execFileSync(command,{cwd:project,shell:true,stdio:'pipe'});
  };
  const inside=(...args)=>execFileSync('git',['-C',turn.worktree,...args],{encoding:'utf8'});
  assert.equal(inside('diff','--cached','--name-only'),'');
  assert.match(inside('status','--porcelain'),/^ M README\.md\n D old\.txt\n\?\? "new file\.bin"\n/);
  assert.deepEqual(readdirSync(join(patch,'..')).filter(name=>name.includes('.index')),[]);

  git('worktree','remove',linked);
  assert.equal(existsSync(turn.worktree),false);
  bringBack(stderr);
  assert.equal(readFileSync(join(project,'README.md'),'utf8'),'Edited');
  assert.deepEqual([...readFileSync(join(project,'new file.bin'))],[0,255,10,13,0]);
  assert.deepEqual([existsSync(join(project,'old.txt')),existsSync(join(project,'key.secret'))],[false,false]);

  // A copy has only a reference to a nested repository, or nothing if just its files changed.
  git('checkout','-q','.'); git('clean','-qfd');
  const repository=path=>{
    execFileSync('git',['init','-q',path]);
    writeFileSync(join(path,'file.txt'),'text');
    execFileSync('git',['-C',path,'add','.']);
    execFileSync('git',['-C',path,'-c','user.name=t','-c','user.email=t@example.invalid','commit','-qm','nested']);
  };
  repository(join(project,'sub'));
  commitAll(git,'submodule');
  checkout();
  stop(`const {execFileSync}=await import('node:child_process'); const repository=${repository};
    writeFileSync(join(request.workspace,'kept.txt'),'kept'); repository(join(request.workspace,'inner'));
    execFileSync('git',['clone','-q',${JSON.stringify(join(project,'sub'))},join(request.workspace,'sub')]); writeFileSync(join(request.workspace,'sub/lost.txt'),'lost')`);
  const nested=await blocked();
  assert.match(nested.turn.reason,/interrupted/);
  assert.deepEqual(nested.turn.retained.nested,['inner','sub']);
  assert.match(readFileSync(nested.turn.retained.patch,'utf8'),/kept\.txt/);
  assert.match(nested.stderr,/so a copy is saved\. The copy does not have the files of inner, sub, .* Move what you need out of it first\. To bring the edits back, run git switch /);
  git('worktree','remove','--force','--force',linked);

  // Git cannot add a repository without a commit, so there is no copy. The reason of the stop stays.
  checkout();
  stop("(await import('node:child_process')).execFileSync('git',['init','-q',join(request.workspace,'inner')])");
  const failed=await blocked();
  assert.match(failed.turn.reason,/interrupted/);
  assert.equal(failed.turn.retained.patch,undefined);
  assert.match(failed.turn.retained.unsaved,/inner/);
  assert.match(failed.stderr,/Reason: Process failed: 1[^]*Next: Any unfinished edits are in .* a copy could not be saved \(error: 'inner\/' .*\)\. Move what you need out of it first\. /);
  git('worktree','remove','--force',linked);

  // A turn that continued from a saved result has edits that apply only on top of that result.
  checkout();
  const settings=join(linked,'mnmx/loop.json'), {items,...config}=JSON.parse(readFileSync(settings));
  writeFileSync(file,worker.replace("Object.assign(response,{summary:'Wrote example'",`writeFileSync(join(request.workspace,'result.txt'),'one\\n');
    writeFileSync(${JSON.stringify(settings)},${JSON.stringify(JSON.stringify({...config,items:[{id:'project.behavior',goal:'project.behavior',expects:'Another result'}]}))}); Object.assign(response,{summary:'Wrote example'`));
  assert.equal((await blocked()).turn.status,'pending');
  stop("writeFileSync(join(request.workspace,'result.txt'),'one\\ntwo\\n')");
  const resumed=await blocked();
  assert.match(resumed.turn.reason,/interrupted/);
  git('worktree','remove','--force',linked);
  bringBack(resumed.stderr);
  assert.equal(readFileSync(join(project,'result.txt'),'utf8'),'one\ntwo\n');
});

test('the loop does not follow a linked .mnmx folder and releases its claim',async t=>{
  const {root,project,git,invoke}=fixture(t);
  const outside=join(root,'outside');
  for(const link of ['.mnmx','.mnmx/worktrees']){
    mkdirSync(join(outside,'worktrees'),{recursive:true});
    if(link!=='.mnmx')mkdirSync(join(project,'.mnmx'));
    symlinkSync(outside,join(project,link));
    await assert.rejects(invoke('loop'),error=>{
      assert.equal(error.code,2);
      const [turn]=JSON.parse(error.stdout).turns;
      assert.ok(turn.reason.startsWith(join(realpathSync(project),link)+' is a link or a file.'),turn.reason);
      assert.match(turn.reason,/Move the link or file away and run the loop again/);
      return true;
    });
    assert.deepEqual(readdirSync(join(outside,'worktrees')),[]);
    assert.equal(git('branch','--list','mnmx*'),'');
    rmSync(join(project,link));
  }
  assert.deepEqual(JSON.parse((await invoke('loop','--status')).stdout).claims,[]);
  // A linked .gitignore is replaced and its target keeps its text.
  mkdirSync(join(project,'.mnmx/worktrees'));
  writeFileSync(join(outside,'profile'),'mine');
  symlinkSync(join(outside,'profile'),join(project,'.mnmx/worktrees/.gitignore'));
  assert.equal((await firstTurn(invoke)).status,'implemented');
  assert.equal(readFileSync(join(outside,'profile'),'utf8'),'mine');
});

test('a branch called mnmx does not stop the loop',async t=>{
  const {git,invoke}=fixture(t);
  // On a disk that ignores case, a packed MNMX is in the way too.
  git('branch','MNMX');
  git('pack-refs','--all');
  const turn=await firstTurn(invoke);
  assert.equal(turn.status,'implemented');
  assert.equal(turn.branch,'mnmx-'+basename(turn.worktree));
  assert.equal(git('rev-parse',turn.branch),turn.candidate);
});

test('unfinished work of version 0.2.1, with its worktree under .git, is still found and taken up again',{skip:process.platform==='win32'},async t=>{
  const {root,project,git,invoke}=fixture(t);
  const proc=execFile(process.execPath,[cli,'loop','--goal','project.behavior'],{cwd:project,env:{...process.env,WAIT_FOR:'continue'}});
  const exited=new Promise(resolve=>proc.once('exit',resolve));
  try {
    for(let n=0;n<120 && !existsSync(join(root,'project.behavior'));n++)await new Promise(r=>setTimeout(r,50));
  } finally {
    proc.kill('SIGKILL');
    await exited;
    writeFileSync(join(root,'continue'),'continue');
  }
  // Give the interrupted run the folder and branch names that version 0.2.1 used.
  const [{run:record,turns:[turn]}]=JSON.parse((await invoke('loop','--status')).stdout).runs;
  const old={worktree:join(record,'work-1'),branch:'codex/mnmx-5930adf2-62f6-4ec7-ae22-e1f423e710a4'};
  git('worktree','move',turn.worktree,old.worktree);
  git('branch','-m',turn.branch,old.branch);
  const claim=join(record,'claim-1.json');
  writeFileSync(claim,JSON.stringify({...read(claim),...old}));
  const [seen]=JSON.parse((await invoke('loop','--status')).stdout).runs;
  assert.equal(seen.status,'interrupted');
  assert.deepEqual([seen.turns[0].worktree,seen.turns[0].branch],[old.worktree,old.branch]);
  let result;
  for(let n=0;n<20 && !result;n++){
    try { result=JSON.parse((await invoke('loop','--goal','project.behavior')).stdout); }
    catch(error){ if(error.code!==1) throw error; await new Promise(r=>setTimeout(r,100)); }
  }
  assert.equal(result?.status,'completed');
  assert.deepEqual(result.recovered,[{item:'project.behavior',worktree:old.worktree}]);
  assert.ok(existsSync(join(old.worktree,'README.md')));
});

test('status sends the person to a worktree only while it exists and holds their unfinished work',async t=>{
  const {root,project,invoke}=fixture(t);
  const file=join(root,'worker.mjs'),worker=readFileSync(file,'utf8');
  const fail=async text=>{
    writeFileSync(file,worker.replace(text,"throw Error('interrupted'); "+text));
    await assert.rejects(invoke('loop','--goal','project.behavior'));
    return JSON.parse((await invoke('loop','--status')).stdout);
  };
  // The worker stops before it writes. The loop's own commit of its settings is not unfinished work.
  let status=await fail("writeFileSync(join(request.workspace,request.queueItem.id");
  assert.equal(status.runs[0].turns[0].retained,undefined);
  assert.equal(status.recovery[0].action,'investigate failure');
  status=await fail("Object.assign(response,{summary:'Wrote example'");
  assert.equal(status.recovery[0].action,'inspect worktree');
  rmSync(join(project,'.mnmx'),{recursive:true});
  status=JSON.parse((await invoke('loop','--status')).stdout);
  assert.equal(status.recovery[0].action,'investigate failure');
  writeFileSync(file,worker);
  assert.equal((await firstTurn(invoke,'--goal','project.behavior')).status,'implemented');
});

test('a turn blocked after Claude Code refused a tool names the tool and file, however the turn ends',async t=>{
  const {root,invoke,configPath}=fixture(t);
  const executable=join(root,'claude.mjs'),config=read(configPath);
  config.agents.builder={type:'claude',executable};
  const blocked=async({verified=true,write=false,is_error=false,loopCheck,maxRepairs=0},reason)=>{
    writeFileSync(executable,`#!/usr/bin/env node
import {readFileSync,writeFileSync} from 'node:fs';
const request=JSON.parse(readFileSync(0,'utf8').split('\\n').at(-1));
if(${write}) writeFileSync(request.workspace+'/new.txt','new');
const permission_denials=request.attempt===1 ? [{tool_name:'Edit',tool_input:{file_path:request.workspace+'/README.md'}}] : [];
console.log(JSON.stringify({subtype:'success',is_error:${is_error},permission_denials,
  usage:{input_tokens:1,cache_read_input_tokens:2,cache_creation_input_tokens:3,output_tokens:4},
  structured_output:{requestHash:request.requestHash,summary:'Done',verified:${verified},verification:'I could not edit the file.'}}));
process.exitCode=${is_error ? 1 : 0};
`,{mode:0o755});
    writeFileSync(configPath,JSON.stringify({...config,maxRepairs,...(loopCheck && {loopCheck})}));
    await assert.rejects(invoke('loop','--goal','project.behavior'),error=>{
      const [turn]=JSON.parse(error.stdout).turns;
      assert.equal(turn.status,'blocked');
      assert.match(turn.reason,reason);
      assert.ok(turn.reason.includes('\nClaude Code refused Edit on '+turn.worktree+'/README.md. '),turn.reason);
      assert.deepEqual(turn.receipt.usage.stages.find(s=>s.stage==='implementation').tokens,{inputTokens:6,cachedInputTokens:2,outputTokens:4});
      return true;
    });
  };
  await blocked({verified:false},/^I could not edit the file\./);
  await blocked({},/^Implementation produced no change/);
  await blocked({write:true,loopCheck:[process.execPath,'-e','process.exit(1)']},/^Process failed: 1; evidence: .*check\n/);
  await blocked({is_error:true},/^Process failed: 1; evidence: .*implementation\n/);
  // The next attempt knows of the refusal and does not ask for the tool again.
  await blocked({verified:false,maxRepairs:1},/^I could not edit the file\./);
});
