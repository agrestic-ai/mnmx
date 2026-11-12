import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,existsSync,readdirSync,rmSync,cpSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {execFileSync} from 'node:child_process';
import {manifest} from './replay.mjs';
import {tmpdir} from 'node:os';
import {runLiveLoop} from './live-loop.mjs';

function fixture(t){
 const root=mkdtempSync(join(tmpdir(),'agrestic-live-test-'));t.after(()=>rmSync(root,{recursive:true,force:true}));
 const bundle=join(root,'bundle'),suiteRoot=join(root,'suite');mkdirSync(bundle);mkdirSync(suiteRoot);
 writeFileSync(join(bundle,'goals.json'),JSON.stringify([{id:'behavior',statement:'Return 2 and be ready',owner:'op:kyle',nextReview:{on:'checked'},hold:{max:0},measure:{demonstrated:true},acceptance:{correct:'Return 2 and ready=true'}}]));
 writeFileSync(join(suiteRoot,'cases.json'),JSON.stringify([{id:'C1',goalId:'behavior',entryId:'correct',scenario:'value',expected:'2'}]));
 writeFileSync(join(suiteRoot,'probes.mjs'),`import {readFileSync} from 'node:fs';const x=JSON.parse(readFileSync(process.argv[2]+'/state.json'));console.log(JSON.stringify([{id:'C1',goalId:'behavior',entryId:'correct',status:x.value===2?'pass':'fail',detail:'value='+x.value}]));`);
 return {project:'fixture',bundle,suiteRoot,suites:[{id:'stable',cases:join(suiteRoot,'cases.json'),command:[process.execPath,join(suiteRoot,'probes.mjs'),'{candidate}']}],output:join(root,'run'),maxRepairs:1,timeoutMs:2000,agentTimeoutMs:3000,models:{builder:'gpt-6.1-terra',reviewer:'gpt-6.1-sol'}};
}
async function exercise(config,handler){
 let done=false;const promise=runLiveLoop(config).finally(()=>{done=true;});const served=[];
 while(!done){
  const requests=join(config.output,'requests');
  if(existsSync(requests))for(const dir of readdirSync(requests)){
   const path=join(requests,dir,'request.json'),response=join(requests,dir,'response.json');
   if(!existsSync(path)||existsSync(response)||served.includes(dir))continue;served.push(dir);
   const r=JSON.parse(readFileSync(path));
   const data=await handler(r,config);
   writeFileSync(response,JSON.stringify({requestHash:r.requestHash,model:r.model,agentId:`test-agent-${dir}`,...data}));
  }
  await new Promise(r=>setTimeout(r,10));
 }
 return {result:await promise,served};
}
function review(r,fail=false){
 mkdirSync(r.reviewOutput,{recursive:true});const reportPath=join(r.reviewOutput,'report.md');writeFileSync(reportPath,fail?'Observed ready=false, required ready=true':'Reviewed behavior; no outstanding scoped failures');
 return {verdict:fail?'fail':'pass',findings:fail?[{goalId:'behavior',entryId:'correct',classification:'clear requirement ignored',expected:'ready=true',observed:'ready=false',evidence:reportPath}]:[],reportPath};
}

test('live build, failed check, independent review, repair and fresh review preserve both attempts',async t=>{
 const c=fixture(t);const {result,served}=await exercise(c,r=>{
  if(r.kind==='review')return review(r,r.attempt===0);
  writeFileSync(join(r.workspace,'state.json'),JSON.stringify({value:r.kind==='build'?1:2,ready:r.kind!=='build'}));return {};
 });
 assert.equal(result.status,'pass');assert.equal(result.fixedCaseRepairSuccess,true);assert.equal(result.acceptanceRecovery,true);assert.equal(result.reviewOnlyRecovery,false);assert.deepEqual(served,['build-0','review-0','repair-1','review-1']);
 const before=JSON.parse(readFileSync(join(c.output,'attempt-0/check/attempt-0/candidate/state.json')));assert.equal(before.value,1);
 const after=JSON.parse(readFileSync(join(c.output,'attempt-1/check/attempt-0/candidate/state.json')));assert.equal(after.value,2);
 assert.equal(JSON.parse(readFileSync(join(c.bundle,'goals.json')))[0].acceptance.correct,'Return 2 and ready=true');
 await assert.rejects(runLiveLoop(c));
});

test('a passing mechanical check cannot bypass a failed independent review',async t=>{
 const c=fixture(t);const {result}=await exercise(c,r=>{
  if(r.kind==='review'){const state=JSON.parse(readFileSync(join(r.candidate,'state.json')));return review(r,!state.ready);}
  writeFileSync(join(r.workspace,'state.json'),JSON.stringify({value:2,ready:r.kind==='repair'}));return {};
 });assert.equal(result.status,'pass');assert.equal(result.attempts.length,2);assert.equal(result.fixedCaseRepairSuccess,false);assert.equal(result.reviewOnlyRecovery,true);
 assert.equal(JSON.parse(readFileSync(join(c.output,'attempt-0/check/attempt-0/measurement.json'))).verdict,'pass');
});

test('review budget exhaustion is recorded without another repair or overwritten attempt',async t=>{
 const c=fixture(t);c.maxRepairs=0;const {result,served}=await exercise(c,r=>{
  if(r.kind==='review')return review(r,true);writeFileSync(join(r.workspace,'state.json'),JSON.stringify({value:1}));return {};
 });assert.equal(result.status,'exhausted');assert.deepEqual(served,['build-0','review-0']);
});

test('wrong model identity, unknown citations and contradictory reviews stop as harness errors',async t=>{
 for(const mode of ['model','citation','contradictory']){
  const c=fixture(t);const {result}=await exercise(c,r=>{
   if(r.kind==='review'){const response=review(r,true);if(mode==='citation')response.findings[0].goalId='invented';if(mode==='contradictory')response.verdict='pass';return response;}
   writeFileSync(join(r.workspace,'state.json'),JSON.stringify({value:2}));return mode==='model'?{model:'wrong-model'}:{};
  });assert.equal(result.status,'error',mode);
 }
});

test('a repair that fixes one case and breaks another records both transitions and stays rejected',async t=>{
 const c=fixture(t);
 const specs=JSON.parse(readFileSync(join(c.bundle,'goals.json')));specs[0].acceptance.preserve='keep must equal 7';writeFileSync(join(c.bundle,'goals.json'),JSON.stringify(specs));
 writeFileSync(join(c.suiteRoot,'cases.json'),JSON.stringify([{id:'C1',goalId:'behavior',entryId:'correct',expected:'2'},{id:'C2',goalId:'behavior',entryId:'preserve',expected:'7'}]));
 writeFileSync(join(c.suiteRoot,'probes.mjs'),`import {readFileSync} from 'node:fs';const x=JSON.parse(readFileSync(process.argv[2]+'/state.json'));console.log(JSON.stringify([{id:'C1',goalId:'behavior',entryId:'correct',status:x.value===2?'pass':'fail',detail:'value='+x.value},{id:'C2',goalId:'behavior',entryId:'preserve',status:x.keep===7?'pass':'fail',detail:'keep='+x.keep}]));`);
 const {result}=await exercise(c,r=>{
  if(r.kind==='review')return review(r);
  writeFileSync(join(r.workspace,'state.json'),JSON.stringify(r.kind==='build'?{value:1,keep:7}:{value:2,keep:0}));return {};
 });
 assert.equal(result.status,'exhausted');
 assert.deepEqual(result.attempts[1].movement.vsPrevious,{regressions:['C2'],repaired:['C1']});
});

test('missing live agent response times out without inventing a completed build',async t=>{
 const c=fixture(t);c.agentTimeoutMs=50;const result=await runLiveLoop(c);
 assert.equal(result.status,'error');assert.match(result.error,/timeout/);assert.equal(result.attempts.length,0);
 assert.ok(existsSync(join(c.output,'requests/build-0/request.json')));
});


test('cohort reports verify sealed complete histories and reject later artifact edits',async t=>{
 const c=fixture(t),parent=dirname(c.output),series=join(parent,'series'),project=join(series,'projects','fixture');
 mkdirSync(project,{recursive:true});cpSync(c.bundle,join(project,'requirements'),{recursive:true});cpSync(c.suiteRoot,join(project,'suite'),{recursive:true});
 const original=c.bundle;c.bundle=join(project,'requirements');c.suiteRoot=join(project,'suite');c.output=join(project,'run');c.suites[0].cases=join(c.suiteRoot,'cases.json');c.suites[0].command[1]=join(c.suiteRoot,'probes.mjs');
 const {result}=await exercise(c,r=>{if(r.kind==='review')return review(r);writeFileSync(join(r.workspace,'state.json'),JSON.stringify({value:2,ready:true}));return {};});assert.equal(result.status,'pass');
 writeFileSync(join(series,'cohort.json'),JSON.stringify({projects:[{name:'fixture',original,originalManifest:manifest(original),requirements:manifest(c.bundle),suite:manifest(c.suiteRoot)}]}));
 writeFileSync(join(project,'historical-results.json'),readFileSync(join(c.output,'attempt-0/check/attempt-0/results.json')));
 const cli=new URL('./live-suite.mjs',import.meta.url).pathname;
 execFileSync(process.execPath,[cli,'seal',series]);execFileSync(process.execPath,[cli,'report',series]);
 assert.equal(JSON.parse(readFileSync(join(series,'summary.json'))).integrity,'sealed run histories verified');
 writeFileSync(join(c.output,'attempt-0/check/attempt-0/candidate/state.json'),'{}');
 assert.throws(()=>execFileSync(process.execPath,[cli,'report',series],{stdio:'pipe'}),/Command failed/);
});

test('scope-grounded review requires an exact acceptance quote and exclusion justification',async t=>{
 for(const mode of ['missing','invented','valid']){
  const c=fixture(t);c.requireScopeGrounding=true;c.maxRepairs=0;
  const {result}=await exercise(c,r=>{
   if(r.kind==='review'){assert.equal(r.scopeGrounding.required,true);const response=review(r,true);if(mode!=='missing'){response.findings[0].requirementQuote=mode==='valid'?'ready=true':'unstated requirement';response.findings[0].scopeJustification='Read all bundle files; this explicitly required state has no excluded scope.';}return response;}
   writeFileSync(join(r.workspace,'state.json'),JSON.stringify({value:2,ready:false}));return {};
  });assert.equal(result.status,mode==='valid'?'exhausted':'error');
 }
});

test('environment preflight failure stops before a build is dispatched',async t=>{
 const c=fixture(t);c.preflight=[process.execPath,'-e','process.exit(7)'];const r=await runLiveLoop(c);
 assert.equal(r.status,'infrastructure');assert.equal(r.attempts.length,0);assert.equal(existsSync(join(c.output,'requests')),false);
});
test('explicit probe infrastructure failure preserves frozen evidence without spending repair budget',async t=>{
 const c=fixture(t);writeFileSync(join(c.suiteRoot,'probes.mjs'),`console.log(JSON.stringify([{id:'C1',goalId:'behavior',entryId:'correct',status:'infrastructure',details:'listen EPERM'}]));`);
 const {result,served}=await exercise(c,r=>{assert.equal(r.kind,'build');writeFileSync(join(r.workspace,'state.json'),'{}');return {};});
 assert.equal(result.status,'infrastructure');assert.deepEqual(served,['build-0']);assert.ok(existsSync(join(c.output,'attempt-0/check/attempt-0/candidate.tar.gz')));assert.equal(existsSync(join(c.output,'attempt-0/check/attempt-0/measurement.json')),false);
});
test('invalid verdict is retained and corrected within the same handoff before attempt sealing',async t=>{
 const c=fixture(t);c.maxResponseCorrections=1;let done=false;const promise=runLiveLoop(c).finally(()=>{done=true;});let invalid;
 while(!done){const dir=join(c.output,'requests');if(existsSync(dir))for(const name of readdirSync(dir)){const path=join(dir,name,'request.json');if(!existsSync(path))continue;const r=JSON.parse(readFileSync(path));const response=join(dir,name,'response.json');if(!existsSync(response)){assert.deepEqual(r.responseSchema.review.verdict,['pass','fail']);if(r.kind==='build')writeFileSync(join(r.workspace,'state.json'),'{"value":2}');const data={requestHash:r.requestHash,model:r.model,agentId:'agent-'+name,...(r.kind==='review'?{...review(r),verdict:'accept'}:{})};writeFileSync(response,JSON.stringify(data));if(r.kind==='review')invalid=readFileSync(response,'utf8');}else if(existsSync(join(dir,name,'validation-0.json'))&&!existsSync(join(dir,name,'response-1.json'))){const old=JSON.parse(readFileSync(response));writeFileSync(join(dir,name,'response-1.json'),JSON.stringify({...old,verdict:'pass'}));}}
 await new Promise(r=>setTimeout(r,10));}
 const result=await promise;assert.equal(result.status,'pass');assert.equal(result.attempts.length,1);assert.equal(result.protocolCorrections.length,1);assert.equal(readFileSync(join(c.output,'requests/review-0/response.json'),'utf8'),invalid);assert.equal(result.agents.length,2);
});

test('protocol correction cannot silently change a submitted builder artifact',async t=>{
 const c=fixture(t);c.maxResponseCorrections=1;let done=false;const promise=runLiveLoop(c).finally(()=>{done=true;});
 while(!done){const dir=join(c.output,'requests/build-0'),path=join(dir,'request.json');if(existsSync(path)){const r=JSON.parse(readFileSync(path));if(!existsSync(join(dir,'response.json'))){writeFileSync(join(r.workspace,'state.json'),'{"value":1}');writeFileSync(join(dir,'response.json'),JSON.stringify({requestHash:r.requestHash,model:'wrong',agentId:'builder'}));}else if(existsSync(join(dir,'validation-0.json'))&&!existsSync(join(dir,'response-1.json'))){writeFileSync(join(r.workspace,'state.json'),'{"value":2}');writeFileSync(join(dir,'response-1.json'),JSON.stringify({requestHash:r.requestHash,model:r.model,agentId:'builder'}));}}await new Promise(r=>setTimeout(r,10));}
 const result=await promise;assert.equal(result.status,'error');assert.match(result.error,/Pinned input changed/);assert.equal(result.attempts.length,0);assert.equal(readFileSync(join(c.output,'requests/build-0/submitted-artifact/state.json'),'utf8'),'{"value":1}');
});
