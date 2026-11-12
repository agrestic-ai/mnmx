import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,rmSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {runLoop} from './loop.mjs';
import {manifest} from './replay.mjs';

function fixture(t,{mode='repair',probe='normal',maxRepairs=2}={}) {
  const root=mkdtempSync(join(tmpdir(),'agrestic-feedback-test-'));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  for(const dir of ['source','bundle','suite']) mkdirSync(join(root,dir));
  writeFileSync(join(root,'source/value.json'),JSON.stringify({value:1,keep:'unchanged'}));
  const cases=[{id:'C01',goalId:'behavior',entryId:'correct',scenario:'Return 2',expected:'2'},{id:'C02',goalId:'behavior',entryId:'preserve',scenario:'Preserve unrelated property',expected:'unchanged'}];
  writeFileSync(join(root,'bundle/goals.json'),JSON.stringify([{id:'behavior',statement:'Correct value and preserve unrelated behavior',owner:'op:kyle',nextReview:{on:'check'},hold:{max:0},measure:{demonstrated:true},acceptance:{correct:'Return 2',preserve:'Retain unchanged'}}]));
  writeFileSync(join(root,'suite/cases.json'),JSON.stringify(cases));
  writeFileSync(join(root,'suite/probe.mjs'),`
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
const mode=${JSON.stringify(probe)};
if(mode==='timeout') await new Promise(r=>setTimeout(r,10000));
if(mode==='crash') {console.error('intentional probe crash');process.exit(2);}
if(mode==='malformed') {console.log('not json');process.exit(0);}
const input=JSON.parse(readFileSync(join(process.argv[2],'value.json')));
if(mode==='mutate') writeFileSync(join(process.argv[2],'value.json'),'{}');
let results=${JSON.stringify(cases)}.map((c,i)=>({...c,status:(i===0?input.value===2:input.keep==='unchanged')?'pass':'fail',detail:i===0?'observed '+input.value:'observed '+input.keep}));
if(mode==='missing') results.pop();
if(mode==='duplicate') results.push(results[0]);
if(mode==='remap') results[0].entryId='preserve';
console.log(JSON.stringify(results));
`);
  writeFileSync(join(root,'builder.mjs'),`
import {readFileSync,writeFileSync} from 'node:fs';
import {join,dirname} from 'node:path';
const request=JSON.parse(readFileSync(process.argv[2]));
const mode=${JSON.stringify(mode)};
writeFileSync(${JSON.stringify(join(root,'builder-called'))},'yes');
if(mode==='tamper-goals') writeFileSync(join(request.bundle,'goals.json'),'[]');
if(mode==='repair') {
 const p=join(request.workspace,'value.json'),value=JSON.parse(readFileSync(p));value.value=2;writeFileSync(p,JSON.stringify(value));
}
if(mode==='wrong-response') request.requestHash='wrong';
writeFileSync(join(dirname(process.argv[2]),'response.json'),JSON.stringify({requestHash:request.requestHash}));
`);
  const config={source:join(root,'source'),bundle:join(root,'bundle'),suiteRoot:join(root,'suite'),suites:[{id:'stable',cases:join(root,'suite/cases.json'),command:[process.execPath,join(root,'suite/probe.mjs'),'{candidate}']}],output:join(root,'run'),maxRepairs,timeoutMs:probe==='timeout'?150:3000,builder:{command:[process.execPath,join(root,'builder.mjs'),'{request}']}};
  return {root,config};
}

async function harnessError(config) {
  try {const result=await runLoop(config);assert.equal(result.status,'error');}
  catch(error) {if(error.code==='ERR_ASSERTION') throw error;}
}

test('executes real probes, rejects initial candidate, repairs once, reruns all cases and preserves original',async t=>{
  const {root,config}=fixture(t);const before=manifest(config.source),goals=manifest(config.bundle);
  const summary=await runLoop(config);
  assert.equal(summary.status,'pass');
  assert.equal(summary.attempts.length,2);
  assert.deepEqual(manifest(config.source),before);
  assert.deepEqual(manifest(config.bundle),goals);
  assert.ok(existsSync(join(root,'builder-called')));
  const original=JSON.parse(readFileSync(join(config.source,'value.json')));assert.equal(original.value,1);
  // A run is append-only: rerunning the same output must refuse instead of replacing history.
  await assert.rejects(runLoop(config));
});

test('retry budget stops a non-repairing builder and zero budget never invokes it',async t=>{
  const first=fixture(t,{mode:'noop',maxRepairs:1});
  const exhausted=await runLoop(first.config);assert.equal(exhausted.status,'exhausted');assert.equal(exhausted.attempts.length,2);
  const second=fixture(t,{maxRepairs:0});
  const initialOnly=await runLoop(second.config);assert.equal(initialOnly.status,'exhausted');assert.equal(initialOnly.attempts.length,1);assert.equal(existsSync(join(second.root,'builder-called')),false);
});

test('probe process errors, invalid evidence, timeout and artifact mutation never trigger repairs or pass',async t=>{
  for(const probe of ['crash','malformed','missing','duplicate','remap','timeout','mutate']) {
    const {root,config}=fixture(t,{probe});await harnessError(config);
    assert.equal(existsSync(join(root,'builder-called')),false,probe);
  }
});

test('refuses changed requirements and mismatched builder response identities',async t=>{
  for(const mode of ['tamper-goals','wrong-response']) {const {config}=fixture(t,{mode});await harnessError(config);}
});

test('an initially compliant artifact stops without requesting a repair',async t=>{
  const {root,config}=fixture(t);writeFileSync(join(config.source,'value.json'),JSON.stringify({value:2,keep:'unchanged'}));
  const result=await runLoop(config);assert.equal(result.status,'pass');assert.equal(result.attempts.length,1);assert.equal(existsSync(join(root,'builder-called')),false);
});

test('handoff waits on its own deadline, consumes the bound response, and rechecks the repair',async t=>{
  const {config}=fixture(t);config.timeoutMs=1000;config.builder={handoff:true,timeoutMs:5000};
  const running=runLoop(config),requestPath=join(config.output,'handoff-1/request.json');
  const deadline=Date.now()+4000;
  while(!existsSync(requestPath)&&Date.now()<deadline) await new Promise(r=>setTimeout(r,25));
  assert.ok(existsSync(requestPath));
  const request=JSON.parse(readFileSync(requestPath));
  assert.deepEqual(request.feedback.failedCaseIds,['C01']);
  await new Promise(r=>setTimeout(r,1200)); // Deliberately longer than the probe timeout.
  writeFileSync(join(request.workspace,'value.json'),JSON.stringify({value:2,keep:'unchanged'}));
  writeFileSync(join(config.output,'handoff-1/response.json'),JSON.stringify({requestHash:request.requestHash}));
  const result=await running;assert.equal(result.status,'pass');assert.equal(result.attempts.length,2);
});

test('invalid budgets and overlapping output fail before creating any run',async t=>{
  const {config}=fixture(t);await assert.rejects(runLoop({...config,maxRepairs:-1}));
  await assert.rejects(runLoop({...config,output:join(config.source,'nested-run')}));
  assert.equal(existsSync(config.output),false);
});

test('context-enabled repair loops preserve acceptance coverage and record inherited context',async t=>{
  const {root,config}=fixture(t);
  const path=join(config.bundle,'goals.json');const goals=JSON.parse(readFileSync(path));
  const charter={id:'charter',statement:'Compatibility is protected',owner:'op:kyle',nextReview:{on:'review'},context:{obligations:['behavior']}};
  goals.push(charter);
  writeFileSync(path,JSON.stringify(goals));
  writeFileSync(join(config.bundle,'submission.json'),JSON.stringify({version:1,contextParent:'charter',guidanceGoals:['charter']}));
  const summary=await runLoop(config);
  assert.equal(summary.status,'pass');assert.equal(summary.attempts.length,2);
  for(const attempt of summary.attempts){
    const measured=JSON.parse(readFileSync(join(attempt.directory,'measurement.json')));
    assert.equal(measured.contexts['testbed.loop.aggregate'].parent,'charter');
    assert.equal(measured.results.length,1);
  }
  assert.ok(existsSync(join(root,'builder-called')));
});
