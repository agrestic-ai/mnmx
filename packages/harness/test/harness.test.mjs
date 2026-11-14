import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,readdirSync,existsSync,rmSync,symlinkSync} from 'node:fs';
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
