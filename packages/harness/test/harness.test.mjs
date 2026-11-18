import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,readdirSync,existsSync,rmSync,symlinkSync,chmodSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {run,resume,report} from '../src/harness.mjs';
import {manifest,read,hash} from '../src/storage.mjs';
function fixture(t,options={}){
 const root=mkdtempSync(join(tmpdir(),'agrestic-harness-test-'));t.after(()=>rmSync(root,{recursive:true,force:true}));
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

import {spawn} from 'node:child_process';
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
 for(const enabled of [false,true]){const f=fixture(t),executable=join(f.root,'fake-codex.mjs'),calls=join(f.root,'codex-argv.jsonl');writeFileSync(executable,`#!/usr/bin/env node\nimport{readFileSync,writeFileSync,appendFileSync}from'node:fs';const prompt=readFileSync(0,'utf8'),r=JSON.parse(prompt.split('Request:\\n')[1]);appendFileSync(${JSON.stringify(calls)},JSON.stringify({args:process.argv.slice(2),kind:r.kind,network:r.repairNetworkAccess})+'\\n');writeFileSync(r.workspace+'/value.json',JSON.stringify({value:r.kind==='repair'?1:0,keep:1}));writeFileSync(r.responsePath,JSON.stringify({requestHash:r.requestHash,summary:'built'}));`);chmodSync(executable,0o755);f.config.agents.builder={type:'codex',executable,model:'fixture'};f.config.repairNetworkAccess=enabled;writeFileSync(f.configPath,JSON.stringify(f.config));const result=await run(f.configPath,f.output);assert.equal(result.status,'pass');const executions=readFileSync(calls,'utf8').trim().split('\n').map(JSON.parse);assert.deepEqual(executions.map(e=>e.kind),['build','repair']);assert.equal(executions[0].args.includes('sandbox_workspace_write.network_access=true'),false);assert.equal(executions[0].network,undefined);assert.equal(executions[1].args.includes('sandbox_workspace_write.network_access=true'),enabled);assert.equal(executions[1].network,enabled);const provenance=read(join(f.output,'attempts/1/build/execution-0000/provenance.json'));assert.equal(provenance.repairNetworkAccess,enabled);}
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
