import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,readdirSync,existsSync,rmSync,symlinkSync,chmodSync} from 'node:fs';
import {join} from 'node:path';
import {hostname,tmpdir} from 'node:os';
import {run,resume,report} from '../src/harness.mjs';
import {normalize} from '../src/contracts.mjs';
import {manifest,read,hash} from '../src/storage.mjs';
function fixture(t,options={}){
 const root=mkdtempSync(join(tmpdir(),'mnmx-harness-test-'));t.after(()=>rmSync(root,{recursive:true,force:true}));
 const bundle=join(root,'bundle'),checks=join(root,'checks');mkdirSync(bundle);mkdirSync(checks);
 const goal={id:'behavior',statement:'Values behave correctly',owner:'op:test',nextReview:{on:'review'},hold:{max:0},measure:{demonstrated:true},acceptance:{value:'The value must equal one.'}};
 writeFileSync(join(bundle,'goals.json'),JSON.stringify([goal]));
 for(const split of ['visible','heldout'])writeFileSync(join(checks,split+'.json'),JSON.stringify([{id:split,goalId:'behavior',entryId:'value',scenario:'read value',expected:'one'}]));
 writeFileSync(join(checks,'probe.mjs'),`import {readFileSync} from 'node:fs';const state=JSON.parse(readFileSync(process.argv[2]+'/value.json'));const split=process.argv[3];const good=split==='heldout'&&${!!options.regression}?state.keep===1:state.value===1;console.log(JSON.stringify([{id:split,goalId:'behavior',entryId:'value',status:good?'pass':'fail',detail:'observed '+JSON.stringify(state)}]));`);
 const adapter=join(root,'adapter.mjs');
 writeFileSync(adapter,`import {readFileSync,writeFileSync,existsSync,appendFileSync} from 'node:fs';const request=JSON.parse(readFileSync(process.argv[2]));appendFileSync(${JSON.stringify(join(root,'calls'))},request.kind+'\\n');if(request.kind!=='review'){const marker=${JSON.stringify(join(root,'failed-once'))};if(${!!options.interrupt}&&!existsSync(marker)){writeFileSync(request.workspace+'/partial.txt','first builder work');writeFileSync(marker,'yes');console.log('partial provider trace');process.exit(7);}writeFileSync(request.workspace+'/value.json',JSON.stringify({value:request.kind==='repair'||${!!options.initialPass}?1:0,keep:request.kind==='repair'?0:1}));writeFileSync(request.responsePath,JSON.stringify({requestHash:request.requestHash,summary:'built'}));}else{writeFileSync(request.responsePath,JSON.stringify({requestHash:request.requestHash,summary:'independent review completed',verdict:'pass',findings:[]}));}`);
 const config={version:1,bundle:'./bundle',checks:{root:'./checks',...Object.fromEntries(['visible','heldout'].map(split=>[split,[{id:split,cases:split+'.json',command:[process.execPath,'{checks}/probe.mjs','{candidate}',split]}]]))},agents:{builder:{type:'command',command:[process.execPath,adapter,'{request}']},reviewer:{type:'command',command:[process.execPath,adapter,'{request}']}},maxRepairs:1,agentTimeoutMs:5000,checkTimeoutMs:5000};
 const configPath=join(root,'config.json');writeFileSync(configPath,JSON.stringify(config));return {root,bundle,checks,config,configPath,output:join(root,'run')};
}
test('resume leaves the project directory and its own status untouched',async t=>{
 const {root}=fixture(t);
 const status=join(root,'status.json');
 const expected='{"note":"Accepted by the project"}\n';
 writeFileSync(status,expected);
 const before=manifest(root);
 await assert.rejects(resume(root));
 assert.equal(readFileSync(status,'utf8'),expected);
 assert.deepEqual(manifest(root),before);
 const other=join(root,'other folder');
 mkdirSync(other);
 writeFileSync(join(other,'pins.json'),'{}');
 await assert.rejects(resume(other),/--output/);
 assert.deepEqual(readdirSync(other),['pins.json']);
 await assert.rejects(resume(join(root,'missing')),/--output/);
 await assert.rejects(resume(status),/--output/);
 assert.equal(existsSync(join(root,'missing')),false);
});

test('a project with similar filenames keeps its own lock and status',async t=>{
 const {root}=fixture(t);
 const {requestAbort,liveStatus}=await import('../src/run-control.mjs');
 mkdirSync(join(root,'attempts'));
 mkdirSync(join(root,'.lock'));
 writeFileSync(join(root,'pins.json'),'{}');
 writeFileSync(join(root,'.lock','owner.json'),JSON.stringify({host:hostname(),pid:100000000,token:'other'}));
 writeFileSync(join(root,'status.json'),'{"status":"other"}');
 const before=manifest(root);
 await assert.rejects(resume(root));
 assert.deepEqual(manifest(root),before);
 assert.throws(()=>liveStatus(root),/--output/);
 assert.throws(()=>requestAbort(root),/--output/);
 assert.throws(()=>report(root),/--output/);
 assert.deepEqual(manifest(root),before);
});

test('only an active reconstruction accepts an abort request',async t=>{
 const {requestAbort,liveStatus}=await import('../src/run-control.mjs');
 const f=fixture(t,{initialPass:true});
 await run(f.configPath,f.output);
 const before=manifest(f.output);
 assert.throws(()=>requestAbort(f.output),/No active reconstruction.*status RUN_DIRECTORY/);
 assert.deepEqual(manifest(f.output),before);
 rmSync(join(f.output,'status.json'));
 assert.throws(()=>liveStatus(f.output),/No status.*resume RUN_DIRECTORY/);
 assert.equal((await resume(f.output)).status,'pass');
});

test('a rejected resume preserves the last recorded status before any new work',async t=>{
 const f=fixture(t,{initialPass:true});
 await run(f.configPath,f.output);
 const status=join(f.output,'status.json'), prior=readFileSync(status,'utf8');
 writeFileSync(f.configPath,'{}');
 await assert.rejects(resume(f.output),/Original config changed/);
 assert.equal(readFileSync(status,'utf8'),prior);
 assert.equal(existsSync(join(f.output,'.lock')),false);
});

test('fresh build, independent review, repair and heldout checks preserve both candidates',async t=>{
 const f=fixture(t);const result=await run(f.configPath,f.output);assert.equal(result.status,'pass');assert.equal(result.totalAttempts,2);assert.equal(result.repairSuccess,true);assert.deepEqual(result.transitions[0].visible.repaired,['visible']);assert.deepEqual(result.transitions[0].heldout.repaired,['heldout']);
 assert.equal(read(join(result.attempts[0].candidate,'value.json')).value,0);assert.equal(read(join(result.attempts[1].candidate,'value.json')).value,1);
 const calls=readFileSync(join(f.root,'calls'),'utf8');assert.equal(calls,'build\nreview\nrepair\nreview\n');
 const repairRequest=read(join(f.output,'attempts/1/build/execution-0000/request.json'));assert.equal(JSON.stringify(repairRequest).includes('heldout'),false);
 const before=manifest(join(f.output,'attempts'));await resume(f.output);assert.deepEqual(manifest(join(f.output,'attempts')),before);assert.equal(readFileSync(join(f.root,'calls'),'utf8'),calls);
});
test('failed dispatch remains sealed and resume retries in a new execution without overwriting it',async t=>{
 const f=fixture(t,{interrupt:true,initialPass:true});await assert.rejects(run(f.configPath,f.output),/Process failed/);
 const failed=join(f.output,'attempts/0/build/execution-0000'),before=manifest(failed);assert.equal(readFileSync(join(failed,'workspace/artifact/partial.txt'),'utf8'),'first builder work');assert.match(readFileSync(join(failed,'stdout.log'),'utf8'),/partial provider trace/);
 const result=await resume(f.output);assert.equal(result.status,'pass');assert.equal(result.totalAttempts,1);assert.deepEqual(manifest(failed),before);assert.ok(existsSync(join(f.output,'attempts/0/build/execution-0001')));
});
test('heldout regression prevents acceptance despite green visible checks and review',async t=>{
 const f=fixture(t,{regression:true});const result=await run(f.configPath,f.output);assert.equal(result.status,'exhausted');assert.equal(result.liveAccepted,true);assert.equal(result.attempts[1].heldoutPassed,false);assert.deepEqual(result.transitions[0].heldout.regressed,['heldout']);
});
test('resume rejects requirement changes before launching another agent',async t=>{
 const f=fixture(t,{interrupt:true});await assert.rejects(run(f.configPath,f.output));writeFileSync(join(f.bundle,'README.md'),'changed');const calls=readFileSync(join(f.root,'calls'),'utf8');await assert.rejects(resume(f.output),/Frozen files changed/);assert.equal(readFileSync(join(f.root,'calls'),'utf8'),calls);
});
test('report and resume say that a run needs the harness version that made it',async t=>{
 const f=fixture(t,{initialPass:true});await run(f.configPath,f.output);
 const path=join(f.output,'pins.json'),pins=read(path);pins.harness['cli.mjs']='0'.repeat(64);writeFileSync(path,JSON.stringify(pins));
 const needs=/Frozen files changed: .*src.*\. This run was made with another version of @mnmx\/harness, and report and resume need that version\.$/;
 assert.throws(()=>report(f.output),needs);await assert.rejects(resume(f.output),needs);
});
test('report rejects modified attempt summaries and completed-stage pointers',async t=>{
 const f=fixture(t,{initialPass:true});await run(f.configPath,f.output);
 const path=join(f.output,'attempts/0/result.json'),bytes=readFileSync(path);const changed=JSON.parse(bytes);changed.passed=false;writeFileSync(path,JSON.stringify(changed));assert.throws(()=>report(f.output),/Attempt result changed/);writeFileSync(path,bytes);
 const cp=join(f.output,'attempts/0/visible/complete.json'),c=read(cp);c.result.passed=false;writeFileSync(cp,JSON.stringify(c));assert.throws(()=>report(f.output),/Stage result pointer changed/);
});
test('resume recovers a sealed successful stage whose completion pointer was not published',async t=>{
 const f=fixture(t,{interrupt:true,initialPass:true});await assert.rejects(run(f.configPath,f.output));await resume(f.output);
 const cp=join(f.output,'attempts/0/build/complete.json');rmSync(cp);const calls=readFileSync(join(f.root,'calls'),'utf8');
 // Simulate interruption before the attempt record was published as well.
 rmSync(join(f.output,'attempts/0/result.json'));const result=await resume(f.output);assert.equal(result.status,'pass');assert.equal(readFileSync(join(f.root,'calls'),'utf8'),calls);
});
test('symlinked output ancestor cannot redirect a run into protected inputs',async t=>{
 const f=fixture(t);symlinkSync(f.bundle,join(f.root,'alias'));await assert.rejects(run(f.configPath,join(f.root,'alias/run')),/separate from inputs/);assert.equal(existsSync(join(f.bundle,'run')),false);
});

import {execFileSync, spawn} from 'node:child_process';
import {createInterface} from 'node:readline';
import {fileURLToPath} from 'node:url';
const cli=fileURLToPath(new URL('../src/cli.mjs',import.meta.url));
async function until(predicate,timeout=10000){const end=Date.now()+timeout;while(!predicate()){if(Date.now()>end)throw Error('Timed out waiting for process checkpoint');await new Promise(r=>setTimeout(r,20));}}
function cliProcess(args){const child=spawn(process.execPath,[cli,...args],{stdio:['ignore','pipe','pipe']});let output='';child.stdout.on('data',x=>{output+=x;});child.stderr.on('data',x=>{output+=x;});const exited=new Promise(r=>child.once('close',code=>r({code,output})));return {child,exited};}
test('SIGTERM during a live CLI build preserves logs and partial work; concurrent resume is refused',async t=>{
 const f=fixture(t,{initialPass:true});const adapter=join(f.root,'adapter.mjs');const old=readFileSync(adapter,'utf8');
 const block=`const blockPath=${JSON.stringify(join(f.root,'blocked-once'))};if(request.kind==='build'&&!existsSync(blockPath)){writeFileSync(blockPath,'yes');writeFileSync(request.workspace+'/partial.txt','interrupted live work');console.log('durable live trace');await new Promise(r=>setTimeout(r,60000));}`;
 writeFileSync(adapter,old.replace("appendFileSync(",block+"appendFileSync("));
 const first=cliProcess(['run',f.configPath,'--output',f.output]);t.after(()=>first.child.kill('SIGKILL'));
 const trace=join(f.output,'attempts/0/build/execution-0000/stdout.log');await until(()=>existsSync(trace)&&readFileSync(trace,'utf8').includes('durable live trace'));
 const concurrent=await cliProcess(['resume',f.output]).exited;assert.equal(concurrent.code,2);assert.match(concurrent.output,/already locked/);
 first.child.kill('SIGTERM');const stopped=await first.exited;assert.equal(stopped.code,2);assert.equal(read(join(f.output,'status.json')).status,'interrupted');
 const previous=join(f.output,'attempts/0/build/execution-0000'),before=manifest(previous);const final=await resume(f.output);assert.equal(final.status,'pass');assert.deepEqual(manifest(previous),before);assert.equal(readFileSync(join(previous,'workspace/artifact/partial.txt'),'utf8'),'interrupted live work');
});
test('SIGKILL leaves nested check process live; resume refuses overlap then preserves and retries',async t=>{
 const f=fixture(t,{initialPass:true});const probe=join(f.checks,'probe.mjs');const original=readFileSync(probe,'utf8');
 writeFileSync(probe,`import {existsSync,writeFileSync} from 'node:fs';const marker=${JSON.stringify(join(f.root,'check-blocked'))};if(!existsSync(marker)){writeFileSync(marker,'yes');console.error('check started');await new Promise(r=>setTimeout(r,60000));}\n`+original);
 const first=cliProcess(['run',f.configPath,'--output',f.output]);t.after(()=>first.child.kill('SIGKILL'));
 const processPath=join(f.output,'attempts/0/visible/execution-0000/visible/process.json');await until(()=>existsSync(processPath)&&existsSync(join(f.root,'check-blocked')));
 const child=read(processPath).pid;t.after(()=>{try{process.kill(child,'SIGKILL');}catch{}});
 first.child.kill('SIGKILL');await first.exited;
 await assert.rejects(resume(f.output),/Prior stage process is still running/);
 try{process.kill(-child,'SIGKILL');}catch{process.kill(child,'SIGKILL');}
 await until(()=>{try{process.kill(child,0);return false;}catch{return true;}},10000);
 const partial=join(f.output,'attempts/0/visible/execution-0000');const before=manifest(partial);const result=await resume(f.output);assert.equal(result.status,'pass');for(const [path,digest] of Object.entries(before))assert.equal(manifest(partial)[path],digest);assert.ok(existsSync(join(partial,'seal.json')));assert.ok(existsSync(join(f.output,'attempts/0/visible/execution-0001')));
});

test('failure-class guidance reaches only repair adapters, remains bound and survives resume',async t=>{
 const f=fixture(t);f.config.repairStrategy='failure-class';writeFileSync(f.configPath,JSON.stringify(f.config));
 const adapter=join(f.root,'adapter.mjs'),code=readFileSync(adapter,'utf8');
 writeFileSync(adapter,code.replace("if(request.kind!=='review'){",`if(request.kind==='repair'){if(request.repairStrategy!=='failure-class'||!request.feedback.instructions.includes('REPAIR-REPORT.md'))throw Error('Repair strategy not delivered to command adapter');writeFileSync(request.workspace+'/REPAIR-REPORT.md','Behavior#value: wrong value; audited related keep behavior. Executed public value check; limitations recorded.');}else if(request.repairStrategy!==undefined)throw Error('Repair policy leaked to nonrepair phase');if(request.kind!=='review'){`));
 const result=await run(f.configPath,f.output);assert.equal(result.status,'pass');assert.equal(result.repairStrategy,'failure-class');
 const path=join(f.output,'attempts/1/build/execution-0000'),request=read(join(path,'request.json'));
 const {requestHash,...body}=request;assert.equal(requestHash,hash(JSON.stringify(body)));assert.equal(request.repairStrategy,'failure-class');assert.match(request.feedback.instructions,/goal ID and entry ID/);assert.match(request.feedback.instructions,/previously passing retained checks/);assert.match(request.feedback.instructions,/state-after-failure/);assert.match(request.feedback.instructions,/not an additional acceptance requirement/);
 assert.equal(read(join(path,'provenance.json')).repairStrategy,'failure-class');assert.equal(existsSync(join(result.attempts[1].candidate,'REPAIR-REPORT.md')),true);
 for(const phase of ['attempts/0/build','attempts/0/review','attempts/1/review']){const r=read(join(f.output,phase,'execution-0000/request.json'));assert.equal(r.repairStrategy,undefined);assert.equal(JSON.stringify(r).includes('REPAIR-REPORT.md'),false);}
 const before=manifest(join(f.output,'attempts'));const resumed=await resume(f.output);assert.equal(resumed.repairStrategy,'failure-class');assert.deepEqual(manifest(join(f.output,'attempts')),before);
 f.config.repairStrategy='targeted';writeFileSync(f.configPath,JSON.stringify(f.config));await assert.rejects(resume(f.output),/Original config changed/);
});
test('default targeted repairs keep existing guidance and invalid strategy launches no adapters',async t=>{
 const f=fixture(t);const result=await run(f.configPath,f.output);assert.equal(result.repairStrategy,'targeted');const r=read(join(f.output,'attempts/1/build/execution-0000/request.json'));assert.equal(r.repairStrategy,'targeted');assert.equal(r.feedback.instructions,'Repair the unchanged requirements. Recheck previous passing behavior. Held-out results are unavailable.');assert.equal(JSON.stringify(r).includes('REPAIR-REPORT.md'),false);assert.equal(r.repairCheckManifest,undefined);assert.equal(existsSync(join(f.output,'attempts/1/build/execution-0000/workspace/repair-checks')),false);
 for(const strategy of ['broader',42,{},false]){const bad=fixture(t);bad.config.repairStrategy=strategy;writeFileSync(bad.configPath,JSON.stringify(bad.config));await assert.rejects(run(bad.configPath,bad.output),/Invalid repairStrategy/);assert.equal(existsSync(join(bad.root,'calls')),false);}
});

test('repair probe allowlist rejects nonvisible mappings, escapes and unbound bytes before dispatch',async t=>{
 for(const kind of ['unknown','heldout','mapping','hash','escape','duplicate','shape','extra']){const f=fixture(t);const source='console.log(JSON.stringify({status:"pass",detail:"ok"}));';writeFileSync(join(f.checks,'seed.mjs'),source);writeFileSync(join(f.root,'outside.mjs'),source);const item={id:'visible',goalId:'behavior',entryId:'value',file:'seed.mjs',sha256:hash(source)};if(kind==='unknown')item.id='absent';if(kind==='heldout')item.id='heldout';if(kind==='mapping')item.entryId='unknown';if(kind==='hash')item.sha256='0'.repeat(64);if(kind==='escape')item.file='../outside.mjs';if(kind==='extra')item.private='extra';f.config.repairChecks=kind==='shape'?{}:kind==='duplicate'?[item,item]:[item];writeFileSync(f.configPath,JSON.stringify(f.config));await assert.rejects(run(f.configPath,f.output),/repairChecks/);assert.equal(existsSync(join(f.root,'calls')),false);}
 for(const value of [null,1,'true',{}]){const f=fixture(t);f.config.repairNetworkAccess=value;writeFileSync(f.configPath,JSON.stringify(f.config));await assert.rejects(run(f.configPath,f.output),/repairNetworkAccess must be boolean/);assert.equal(existsSync(join(f.root,'calls')),false);}
});
test('Codex network permission is opt-in and applies only to repair invocations',async t=>{
 for(const enabled of [false,true]){const f=fixture(t),executable=join(f.root,'fake-codex.mjs'),calls=join(f.root,'codex-argv.jsonl');writeFileSync(executable,`#!/usr/bin/env node\nimport{readFileSync,writeFileSync,appendFileSync}from'node:fs';const prompt=readFileSync(0,'utf8'),r=JSON.parse(prompt.split('Request:\\n')[1]);appendFileSync(${JSON.stringify(calls)},JSON.stringify({args:process.argv.slice(2),kind:r.kind,network:r.repairNetworkAccess})+'\\n');writeFileSync(r.workspace+'/value.json',JSON.stringify({value:r.kind==='repair'?1:0,keep:1}));writeFileSync(r.responsePath,JSON.stringify({requestHash:r.requestHash,summary:'built'}));`);chmodSync(executable,0o755);f.config.agents.builder={type:'codex',executable,model:'fixture'};f.config.agents.orchestrator=false;f.config.repairNetworkAccess=enabled;writeFileSync(f.configPath,JSON.stringify(f.config));const result=await run(f.configPath,f.output);assert.equal(result.status,'pass');const executions=readFileSync(calls,'utf8').trim().split('\n').map(JSON.parse);assert.deepEqual(executions.map(e=>e.kind),['build','repair']);assert.equal(executions[0].args.includes('sandbox_workspace_write.network_access=true'),false);assert.equal(executions[0].network,undefined);assert.equal(executions[1].args.includes('sandbox_workspace_write.network_access=true'),enabled);assert.equal(executions[1].network,enabled);const provenance=read(join(f.output,'attempts/1/build/execution-0000/provenance.json'));assert.equal(provenance.repairNetworkAccess,enabled);}
});

test('post-run compatibility failures accompany an intact gate verdict', async t => {
 const {attachDiagnostics, withDiagnostics} = await import('../src/diagnostics.mjs');
 const f = fixture(t, {initialPass: true});
 const result = await run(f.configPath, f.output);
 assert.equal(result.compatibility.status, 'unmeasured');
 const observation = {attempt: 0, identity: result.attempts[0].artifact.files,
   rows: [{id: 'reload', status: 'fail', detail: 'Reload lost the saved value'}]};
 const file = join(f.root, 'observations.json');
 const attach = data => {
   writeFileSync(file, JSON.stringify(data));
   attachDiagnostics(f.output, 'external', file);
 };
 assert.throws(() => attach({...observation, identity: {}}), /different candidate/);
 attach(observation);
 attach(observation);
 const summary = report(f.output);
 assert.equal(summary.status, 'pass');
 assert.equal(summary.compatibility.status, 'known-failures');
 assert.deepEqual(summary.compatibility.suites[0].failures, observation.rows);
 assert.deepEqual(withDiagnostics(f.output, read(join(f.output, 'status.json'))), summary);
 assert.throws(() => attach({...observation, rows: []}), /Empty diagnostic/);
 assert.throws(() => attach({...observation, rows: [{...observation.rows[0], status: 'pass'}]}), /EEXIST/);
 const stored = join(f.output, 'supplemental/0/external.json');
 const tampered = read(stored);
 tampered.document = tampered.document.replace('"fail"', '"pass"');
 writeFileSync(stored, JSON.stringify(tampered));
 assert.throws(() => report(f.output), /diagnostic evidence changed/);
});

test('Codex plans, builds and independently reviews with the selected role models', async t => {
 for (const override of [false, true]) {
  const f = fixture(t);
  const executable = join(f.root, 'codex-fixture.mjs');
  writeFileSync(executable, `#!/usr/bin/env node
import {readFileSync, writeFileSync, appendFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const args = process.argv.slice(2);
const prompt = readFileSync(0, 'utf8');
const request = JSON.parse(prompt.split('Request:\\n')[1]);
const {kind, attempt} = request;
const implementation = kind === 'build' || kind === 'repair';
const enabled = implementation && ${override};
assert.equal(args.includes('--ephemeral'), !enabled);
if (enabled) {
 assert.deepEqual(request.implementor,{type:'codex',model:'custom-build'});
 assert.ok(prompt.includes('fork_turns="none" and model="custom-build"'));
} else assert.equal(request.implementor,undefined);
assert.equal(request.subagents, implementation ? enabled : undefined);
for (const flag of ['multi_agent', 'multi_agent_v2']) assert.ok(args.includes('features.'+flag+'='+enabled));
assert.equal(request.subagentPrompt, enabled ? 'Assign disjoint modules.' : undefined);
const response = {requestHash:request.requestHash, summary:kind};
const steps = ['Implement the required value for attempt ' + attempt, 'Verify its public behavior'];
if (kind === 'plan') {
 if (attempt) {
  assert.equal(request.feedback.failed[0].id, 'visible');
  assert.equal(JSON.parse(readFileSync(request.workspace+'/value.json')).value, 0);
 }
 response.plan = steps;
} else if (kind === 'review') {
 assert.equal(request.plan, undefined);
 Object.assign(response, {verdict:'pass', findings:[]});
 if(request.failedCaseIds?.length)response.dispositions=request.failedCaseIds.map(caseId=>({caseId,compliant:true,reason:'Reviewer disagrees with this check.'}));
} else {
 assert.deepEqual(request.plan, steps);
 writeFileSync(request.workspace+'/value.json', JSON.stringify({value:attempt, keep:1}));
}
appendFileSync(${JSON.stringify(join(f.root,'calls'))}, JSON.stringify([kind, args[args.indexOf('--model')+1], args[args.indexOf('--sandbox')+1]])+'\\n');
writeFileSync(request.responsePath, JSON.stringify(response));
`, {mode: 0o755});
  const models = override
   ? {orchestrator:'custom-plan', builder:'custom-build', reviewer:'custom-review'}
   : {orchestrator:'gpt-6.3-astra', builder:'gpt-6.1-terra', reviewer:'gpt-6.3-astra'};
  f.config.agents = {builder:{type:'codex',executable}, reviewer:{type:'codex',executable}};
  if (override) for (const [role, model] of Object.entries(models)) {
   f.config.agents[role] = {type:'codex',executable,model};
  }
  if (override) f.config.agents.builder.subagents = true;
  f.config.agents.builder.subagentPrompt = 'Assign disjoint modules.';
  writeFileSync(f.configPath, JSON.stringify(f.config));
  const result = await run(f.configPath, f.output);
  assert.equal(result.status, 'pass');
  const calls = readFileSync(join(f.root, 'calls'), 'utf8').trim().split('\n').map(JSON.parse);
  assert.deepEqual(calls, [
   ['plan',models.orchestrator,'read-only'], ['build',override?models.orchestrator:models.builder,'workspace-write'], ['review',models.reviewer,'read-only'],
   ['plan',models.orchestrator,'read-only'], ['repair',override?models.orchestrator:models.builder,'workspace-write'], ['review',models.reviewer,'read-only'],
  ]);
 }
});

test('an invalid plan blocks the build and a completed plan survives a builder retry', async t => {
 const f = fixture(t, {interrupt:true, initialPass:true});
 const planner = join(f.root, 'planner.mjs');
 writeFileSync(planner, `import {readFileSync,writeFileSync,existsSync} from 'node:fs';
const r = JSON.parse(readFileSync(process.argv[2]));
const marker = ${JSON.stringify(join(f.root, 'planner-called'))};
const plan = existsSync(marker) ? ['Implement the public interface'] : [' '];
writeFileSync(marker, 'called');
writeFileSync(r.responsePath, JSON.stringify({requestHash:r.requestHash,summary:'planned',plan}));`);
 f.config.agents.orchestrator = {type:'command', command:['{node}',planner,'{request}']};
 writeFileSync(f.configPath, JSON.stringify(f.config));
 await assert.rejects(run(f.configPath, f.output), /nonblank steps/);
 assert.equal(existsSync(join(f.root, 'calls')), false);
 await assert.rejects(resume(f.output), /Process failed/);
 const planning = join(f.output, 'attempts/0/plan');
 const saved = manifest(planning);
 assert.equal((await resume(f.output)).status, 'pass');
 assert.deepEqual(manifest(planning), saved);
 const response = join(planning, 'execution-0001/response.json');
 writeFileSync(response, JSON.stringify({...read(response), plan:['Something else']}));
 assert.throws(() => report(f.output), /Sealed stage changed/);
});

test('Pi and Claude Code can each plan, implement, repair and independently review', async t => {
 for (const builder of ['pi','claude']) {
  const reviewer = builder === 'pi' ? 'claude' : 'pi';
  const f = fixture(t);
  for (const runtime of [builder, reviewer]) {
   const executable = join(f.root, runtime);
   writeFileSync(executable, `#!/usr/bin/env node
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
const args = process.argv.slice(2);
const value = key => args[args.indexOf(key)+1];
const prompt = readFileSync(0,'utf8');
const [body, inlineSchema] = prompt.split('\\nReturn the final JSON');
const request = JSON.parse(body.split('Request:\\n')[1]);
const {kind, attempt, workspace, requestHash} = request;
const pi = ${runtime === 'pi'};
const schema = JSON.parse(pi ? inlineSchema.split('Response schema:\\n')[1] : value('--json-schema'));
assert.equal(process.cwd()+'/artifact', workspace);
assert.equal(schema.properties.requestHash.const, requestHash);
assert.ok(args.includes('--print'));
assert.ok(args.includes(pi ? '--no-session' : '--no-session-persistence'));
assert.equal(args.includes('--model'), kind !== 'review');
if (kind !== 'review') assert.equal(value('--model'), 'manager-model');
const implementation = ['build','repair'].includes(kind);
assert.equal(value('--tools').toLowerCase().includes('write'), implementation);
assert.equal(value('--tools').split(',').includes(pi ? 'subagent' : 'Agent'), implementation);
if (!pi) assert.equal(args.slice(args.indexOf('--allowedTools')+1).includes('Agent'), implementation);
if (implementation) {
 assert.equal(request.implementor.model,'builder-model');
 if (pi) assert.match(readFileSync('.pi/agents/implementor.md','utf8'),/model: "builder-model"/);
 else assert.equal(JSON.parse(value('--settings')).env.CLAUDE_CODE_SUBAGENT_MODEL,'builder-model');
}
const response = {requestHash,summary:kind};
if (kind === 'review') {
 assert.equal(request.plan,undefined);
 assert.ok(schema.properties.findings);
 Object.assign(response, {verdict:'pass',findings:[]});
 if(request.failedCaseIds?.length)response.dispositions=request.failedCaseIds.map(caseId=>({caseId,compliant:true,reason:'Reviewer disagrees with this check.'}));
} else if (kind === 'plan') {
 response.plan = ['Implement attempt '+attempt];
} else {
 assert.deepEqual(request.plan, ['Implement attempt '+attempt]);
 writeFileSync(workspace+'/value.json',JSON.stringify({value:attempt,keep:1}));
}
console.log(JSON.stringify(pi ? response : {type:'result',subtype:'success',is_error:false,session_id:'claude-'+kind,structured_output:response}));
`, {mode:0o755});
  }
  f.config.agents = {builder:{type:builder, model:'builder-model', executable:join(f.root,builder)},
   reviewer:{type:reviewer, executable:join(f.root,reviewer)}};
  assert.deepEqual(normalize(f.config, f.root).agents.orchestrator,
   {type:'codex',model:'gpt-6.3-astra',executable:'codex'});
  f.config.agents.orchestrator = {...f.config.agents.builder,model:'manager-model'};
  f.config.agents.builder.subagents = true;
  writeFileSync(f.configPath, JSON.stringify(f.config));
  const result = await run(f.configPath, f.output);
  assert.equal(result.status, 'pass');
  assert.equal(result.totalAttempts, 2);
  for (const [phase, runtime] of [['plan',builder], ['build',builder], ['review',reviewer]]) {
   const provenance = read(join(f.output,'attempts/0',phase,'execution-0000/provenance.json'));
   assert.equal(provenance.adapter, runtime);
   assert.deepEqual(provenance.providerSessions, runtime === 'pi' ? [] : ['claude-'+phase]);
  }
 }
});

test('an unsuccessful Claude result or malformed Pi response stops before implementation', async t => {
 for (const runtime of ['claude','pi']) {
  const f = fixture(t);
  const executable = join(f.root,runtime);
  writeFileSync(executable, '#!/usr/bin/env node\nconsole.log('+JSON.stringify(runtime === 'pi' ? 'no JSON' :
   JSON.stringify({subtype:'error_max_turns',is_error:true,structured_output:{summary:'incomplete'}}))+');', {mode:0o755});
  f.config.agents.orchestrator = {type:runtime,executable};
  writeFileSync(f.configPath,JSON.stringify(f.config));
  await assert.rejects(run(f.configPath,f.output), runtime === 'pi' ? SyntaxError : /no successful structured response/);
  assert.ok(existsSync(join(f.output,'attempts/0/plan/execution-0000/stdout.log')));
  assert.equal(existsSync(join(f.output,'attempts/0/build')),false);
 }
});

test('a command orchestrator directs implementor jobs and follow-ups across builds and repairs', async t => {
 const f = fixture(t);
 const manager = join(f.root,'manager.mjs');
 writeFileSync(manager, `import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const r=JSON.parse(readFileSync(process.argv[2]));
const response={requestHash:r.requestHash,summary:'verified'};
if (r.kind==='plan') response.plan=['Deliver the interface'];
else {
 assert.equal(r.kind,'coordinate');
 assert.equal(r.subagentPrompt,'Split work by module.');
 assert.deepEqual(r.implementor,{type:'command',model:null});
 assert.equal(r.implementationKind,r.attempt?'repair':'build');
 if (r.history.length) assert.equal(r.history.at(-1).summary,'built');
 response.nextTask=['Implement the interface','Check the boundary cases'][r.history.length]??null;
}
writeFileSync(r.responsePath, JSON.stringify(response));`);
 f.config.agents.orchestrator={type:'command',command:['{node}',manager,'{request}']};
 Object.assign(f.config.agents.builder,{subagents:true,subagentPrompt:'Split work by module.'});
 writeFileSync(f.configPath,JSON.stringify(f.config));
 assert.equal((await run(f.configPath,f.output)).status,'pass');
 for (const attempt of [0,1]) {
  const dir=join(f.output,'attempts',String(attempt),'build/execution-0000');
  assert.equal(read(join(dir,'provenance.json')).role,'orchestrator');
  const evidence=read(join(dir,'delegation.json'));
  assert.equal(evidence.status,'observed');
  assert.equal(evidence.workerCount,2);
  assert.ok(evidence.workers.every(worker=>worker.status==='completed'));
  for (const [i,assignment] of ['Implement the interface','Check the boundary cases'].entries()) {
   const {requestHash,...body}=read(join(dir,'implementor-'+i,'request.json'));
   assert.equal(requestHash,hash(JSON.stringify(body)));
   assert.equal(body.parentRequestHash,read(join(dir,'request.json')).requestHash);
   assert.deepEqual(body.plan,['Deliver the interface']);
   assert.equal(body.assignment,assignment);
   assert.equal(body.subagents,false);
   assert.equal(body.subagentPrompt,undefined);
   assert.equal(!!body.feedback,!!attempt);
  }
 }
 const calls=readFileSync(join(f.root,'calls'),'utf8');
 assert.equal(calls,'build\nbuild\nreview\nrepair\nrepair\nreview\n');
 assert.equal((await resume(f.output)).status,'pass');
 assert.equal(readFileSync(join(f.root,'calls'),'utf8'),calls);
 f.config.agents.builder.subagents=false;
 writeFileSync(f.configPath,JSON.stringify(f.config));
 await assert.rejects(resume(f.output),/Original config changed/);
});

test('builder subagent settings require the right role and types', t => {
 const f = fixture(t);
 for (const [role,options] of [
  ['builder',{subagents:'true'}], ['builder',{subagents:null}], ['builder',{subagentPrompt:23}],
  ['reviewer',{subagents:true}], ['orchestrator',{subagentPrompt:'delegate'}],
 ]) {
  const config = structuredClone(f.config);
  config.agents[role] = {...config.agents.builder, ...options};
  assert.throws(() => normalize(config, f.root), /subagent/i);
 }
});

test('Codex manages a command worker in its own runtime and must dispatch before finishing', async t => {
 const f = fixture(t,{initialPass:true});
 const executable = join(f.root,'codex-manager.mjs');
 const marker = join(f.root,'allow-worker');
 writeFileSync(executable,`#!/usr/bin/env node
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import assert from 'node:assert/strict';
const r=JSON.parse(readFileSync(0,'utf8').split('Request:\\n')[1]);
const args=process.argv.slice(2);
assert.equal(args[args.indexOf('--model')+1],'manager-model');
assert.equal(args[args.indexOf('--sandbox')+1],'read-only');
assert.ok(args.includes('features.multi_agent=false'));
const reply={requestHash:r.requestHash,summary:'Coordinator decision'};
if (r.kind==='plan') reply.plan=['Implement the required interface'];
else reply.nextTask=existsSync(${JSON.stringify(marker)}) && !r.history.length ? 'Implement the interface' : null;
writeFileSync(r.responsePath,JSON.stringify(reply));`,{mode:0o755});
 f.config.agents.builder.subagents=true;
 f.config.agents.orchestrator=false;
 assert.throws(()=>normalize(f.config,f.root),/requires an orchestrator/);
 f.config.agents.orchestrator={type:'codex',model:'manager-model',executable};
 writeFileSync(f.configPath,JSON.stringify(f.config));
 await assert.rejects(run(f.configPath,f.output),/without dispatching an implementor/);
 assert.equal(existsSync(join(f.root,'calls')),false);
 writeFileSync(marker,'ready');
 assert.equal((await resume(f.output)).status,'pass');
 assert.equal(readFileSync(join(f.root,'calls'),'utf8'),'build\nreview\n');
 const dir=join(f.output,'attempts/0/build/execution-0001');
 assert.equal(read(join(dir,'provenance.json')).requestedModel,'manager-model');
 assert.equal(read(join(dir,'implementor-0/provenance.json')).adapter,'command');
});

test('JSON run streams actual stages and returns the saved report', async t => {
 const f = fixture(t, {initialPass: true});
 // The builder can finish only after the client has received its stage event.
 const release = join(f.root, 'client-ready');
 const adapter = join(f.root, 'adapter.mjs');
 writeFileSync(adapter, readFileSync(adapter, 'utf8').replace("if(request.kind!=='review'){",
   `if(request.kind==='build') while(!existsSync(${JSON.stringify(release)})) await new Promise(resolve=>setTimeout(resolve,10));
    if(request.kind!=='review'){`));
 const {child, exited} = cliProcess(['--json', 'run', f.configPath, '--output', f.output]);
 const events = [];
 for await (const line of createInterface({input: child.stdout})) {
   const event = JSON.parse(line);
   events.push(event);
   if (event.type === 'progress' && event.data.stage === 'build') writeFileSync(release, 'ready');
 }
 const {code, output} = await exited;
 assert.equal(code, 0, output);
 assert.equal(events[0].type, 'started');
 const updates = events.slice(1, -1);
 assert.deepEqual(updates.map(e => e.data.stage), ['build', 'freeze', 'visible', 'review', 'heldout']);
 const saved = read(join(f.output, 'status.json'));
 assert.ok(updates.every(e => e.type === 'progress' && e.data.attempt === 0 && e.data.run === saved.output));
 assert.deepEqual(events.at(-1), {version: 1, type: 'result', exitCode: 0, result: saved});
 const resumed = await cliProcess(['--json', 'resume', f.output]).exited;
 assert.equal(resumed.code, 0, resumed.output);
 assert.deepEqual(resumed.output.trimEnd().split('\n').map(line => JSON.parse(line).type), ['started', 'result']);
});

test('abort interrupts the active invocation and resume uses a new execution',async t=>{
 const {requestAbort,liveStatus}=await import('../src/run-control.mjs');
 const f=fixture(t,{initialPass:true});
 const adapter=join(f.root,'adapter.mjs');
 const original=readFileSync(adapter,'utf8');
 writeFileSync(adapter,'console.error("waiting for operator");setInterval(()=>{},1000)');
 const running=assert.rejects(run(f.configPath,f.output),/aborted[\s\S]*with npx --no-install mnmx-harness resume/);
 const deadline=Date.now()+5000;
 while(Date.now()<deadline && (!existsSync(join(f.output,'status.json')) || !liveStatus(f.output).activity?.stderrBytes))await new Promise(r=>setTimeout(r,25));
 assert.ok(liveStatus(f.output).activity.stderrBytes);
 assert.equal(requestAbort(f.output).status,'abort-requested');
 await running;
 assert.equal(liveStatus(f.output).status,'interrupted');
 writeFileSync(adapter,original);
 assert.equal((await resume(f.output)).status,'pass');
});

test('doctor reports missing executables and unanchored quotes without dispatch',async t=>{
 const {doctor}=await import('../src/operator.mjs');
 const f=fixture(t);
 const cases=read(join(f.checks,'visible.json'));
 cases[0].expected='Say “exact phrase”';
 writeFileSync(join(f.checks,'visible.json'),JSON.stringify(cases));
 f.config.agents.reviewer={type:'pi',executable:'missing-reviewer-for-test'};
 writeFileSync(f.configPath,JSON.stringify(f.config));
 const result=doctor(f.configPath);
 assert.equal(result.ok,false);
 // Other names under "agents" are a person's notes.
 Object.assign(f.config.agents,{_builder:'old one',note:{type:'later'}});
 writeFileSync(f.configPath,JSON.stringify(f.config));
 assert.deepEqual(doctor(f.configPath),result);
 f.config.agents.feedbackConsumer={type:'claude'};
 writeFileSync(f.configPath,JSON.stringify(f.config));
 assert.equal(doctor(f.configPath).checks.find(c=>c.role==='feedbackConsumer').executable,'claude');
 assert.deepEqual(result.unanchoredQuotes,[{split:'visible',caseId:'visible',literal:'exact phrase'}]);
 assert.equal(existsSync(f.output),false);
});

test('response publication accepts identical content while preserving conflicting evidence',async t=>{
 const {saveResponse}=await import('../src/agents.mjs');
 const f=fixture(t), path=join(f.root,'response.json');
 saveResponse(path,{b:2,a:1});saveResponse(path,{a:1,b:2});
 assert.throws(()=>saveResponse(path,{a:2}),/EEXIST/);
 assert.deepEqual(read(path),{b:2,a:1});
});

test('Pi repeat detector compares completed reads including arguments and result content',async()=>{
 const {piReviewProgress}=await import('../src/pi-progress.mjs');
 const monitor=piReviewProgress(3),activity={};
 const turn=(path,id)=>Buffer.from(JSON.stringify({type:'turn_end',message:{role:'assistant',content:[
  {type:'toolCall',name:'read',id,arguments:{path}}]},toolResults:[{toolCallId:id,content:'same'}]})+'\n');
 for(const path of ['a','a','b','b'])monitor.observe(turn(path,activity.completedTurns),activity);
 assert.equal(activity.completedTurns,4);
 assert.throws(()=>monitor.observe(turn('b',99),activity),/3 consecutive turns/);
});

test('external playtests and completed runs reach version-aware goal triage outside the repair loop', async t => {
 const f = fixture(t, {regression:true});
 const upstream = join(f.root, 'upstream');
 mkdirSync(upstream);
 writeFileSync(join(upstream,'README.md'), 'Cooperative game');
 const feedback = async (...args) => {
   const {code, output} = await cliProcess(['feedback', ...args, '--project', upstream]).exited;
   assert.equal(code, 0, output);
   return JSON.parse(output);
 };
 const file = join(f.root,'playtest.json');
 const entry = {source:'user', origin:'playtest/42', observation:'Partner distress was invisible.'};
 writeFileSync(file, JSON.stringify(entry));
 assert.equal((await cliProcess(['feedback','submit',file,'--project',upstream]).exited).code, 2);
 writeFileSync(file, JSON.stringify({...entry, version:'v1'}));
 const submitted = await feedback('submit',file);
 assert.deepEqual(await feedback('submit',file), submitted);
 await run(f.configPath, f.output);
 const generated = await feedback('from-run',f.output,'--version','v2');
 writeFileSync(file, JSON.stringify(generated));
 assert.deepEqual(await feedback('submit', file), generated);
 assert.equal(generated.source,'harness');
 assert.equal(JSON.parse(generated.observation).failures[0].id,'heldout');
 const git = (...args) => execFileSync('git', ['-C', upstream, ...args], {stdio:'pipe'});
 git('init','-q');
 git('add','README.md');
 git('-c','user.name=Feedback Test','-c','user.email=test@example.com','commit','-qm','game');
 const controls = join(upstream,'mnmx');
 mkdirSync(controls);
 writeFileSync(join(controls,'goals.json'),readFileSync(join(f.bundle,'goals.json')));
 writeFileSync(join(controls,'loop.json'), JSON.stringify({version:1, bundle:'.', items:[]}));
 writeFileSync(file, JSON.stringify({...entry, version:'v2'}));
 const currentPlaytest = await feedback('submit',file);
 const adapter = join(f.root, 'consumer.mjs');
 writeFileSync(adapter, `
 import {readFileSync,writeFileSync} from 'node:fs';
 const r = JSON.parse(readFileSync(process.argv[2]));
 const older = r.feedback.version !== r.currentVersion;
 const work = !older && r.feedback.source === 'user';
 writeFileSync(r.responsePath, JSON.stringify({requestHash:r.requestHash, disposition:older?'outdated':work?'queue-work':'change-goal',
   reason:older?'The new HUD shows distress.':'Define persistence.', goalId:older?null:r.goals[0].id,
   expectedOutcome:work?'Show the partner distress indicator during ordinary play.':null,
   proposedChange:older||work?null:'Preserve progress between levels.'}));
 `);
 f.config.agents.reviewer.command = [process.execPath,adapter,'{request}'];
 writeFileSync(f.configPath, JSON.stringify(f.config));
 const triage = () => feedback('triage',f.configPath,'--version','v2');
 const {decisions} = await triage();
 assert.equal(decisions.length, 3);
 assert.equal(decisions.find(d => d.id === submitted.id).disposition,'outdated');
 assert.equal(decisions.find(d => d.id === generated.id).goalId,'behavior');
 const queued = decisions.find(d => d.id === currentPlaytest.id).workItem;
 assert.equal(queued.goal,'behavior');
 assert.equal(queued.feedbackId,currentPlaytest.id);
 const {initializeGoals, projectQueue, projectSettings, queueGoal} = await import('@mnmx/engine/project');
 initializeGoals(upstream);
 git('add','mnmx');
 git('-c','user.name=Feedback Test','-c','user.email=test@example.com','commit','-qm','queue controls');
 const linked = join(f.root,'linked');
 git('worktree','add','--detach',linked);
 assert.deepEqual(projectSettings(linked).items,[queued]);
 const queue = projectQueue(upstream);
 const request = queue.queue(queueGoal);
 assert.deepEqual(request.items,[queued]);
 const claim = await queue.engine.claimNext(request);
 assert.equal(claim.status,'claimed');
 assert.equal(claim.item.expects,'Show the partner distress indicator during ordinary play.');
 writeFileSync(adapter,'throw Error("unexpected rerun")');
 assert.deepEqual((await triage()).decisions, decisions);
});

test('a Claude Code login failure reports the CLI message', async t => {
 const root = mkdtempSync(join(tmpdir(),'mnmx-claude-')), {runAgent} = await import('../src/agents.mjs');
 t.after(() => rmSync(root,{recursive:true,force:true}));
 const executable = join(root,'claude');
 writeFileSync(executable,"#!/usr/bin/env node\nconsole.log(JSON.stringify({type:'result',subtype:'success',is_error:true,result:' Not logged in \u00b7 Please run /login '+'x'.repeat(400)}));\n");
 chmodSync(executable,0o755);
 const dir = join(root,'run');
 mkdirSync(dir);
 const request = {kind:'review',workspace:root,responsePath:join(dir,'response.json')};
 await assert.rejects(runAgent({type:'claude',executable},request,{type:'object'},'prompt',{cwd:root,dir,timeoutMs:20000}),
  error => /structured response: Not logged in \u00b7 Please run \/login x+; see .*stdout\.log/.test(error.message) && error.message.length < 500);
});
