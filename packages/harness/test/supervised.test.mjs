import assert from 'node:assert/strict';
import {test} from 'node:test';
import {hash} from '../src/storage.mjs';
import {chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {startSupervised,supervisedAction,supervisedCommand} from '../src/supervised.mjs';

const cli = fileURLToPath(new URL('../src/cli.mjs',import.meta.url));
function fixture(t,extra={},repo=false) {
  const top = mkdtempSync(join(tmpdir(),'mnmx-supervised-'));
  t.after(()=>rmSync(top,{recursive:true,force:true}));
  const project = repo ? join(top,'sub') : top;
  if (repo) {mkdirSync(project);execFileSync('git',['init','-q'],{cwd:top});}
  const json = (name,data)=>writeFileSync(join(project,name),JSON.stringify(data));
  mkdirSync(join(project,'src'));
  json('goals.json',[{id:'quality',statement:'Capture gaps',owner:'role:maintainer',nextReview:{on:'change'},critique:'Do gaps survive?'}]);
  json('retained.json',{missing:['a','b','c','d']});
  writeFileSync(join(project,'live.sqlite'),'private');
  writeFileSync(join(project,'src/app.mjs'),"console.log(JSON.stringify({gaps:1}))");
  const config = join(project,'config.json');
  json('config.json',{version:1,source:'.',bundle:'.',candidate:{include:['src','retained.json'],scratchEnv:['CATALOG_DIR']},
    replayCases:[{id:'gaps',input:'retained.json',command:['{node}','src/app.mjs','{input}'],assert:{gaps:4}}],...extra});
  return {config,project};
}

const finding = {assessments:[],summary:'Missing gaps',evidence:[{path:'src/app.mjs',quote:'gaps:1'}],gap:'Grouped gaps',nextStep:'Count each gap',readyToPlan:true};
const plan = {acquire:null,summary:'Fix',plan:[{action:'Count gaps',contract:'Retained response',claim:'Four gaps survive',evidenceIds:['source:retained.json'],goals:['quality'],rationale:'Preserve facts',tradeoff:null,verify:'Replay'}],goalProposals:[]};
const done = {summary:'Changed parser',verified:true,verification:'Run case'};
const respond = (s,body)=>supervisedAction(s.run,{requestHash:s.token,...body});

test('supervised replay preserves early edits, validates stage responses, and verifies a disposable candidate',async t=>{
  const {config,project} = fixture(t);
  const first = await startSupervised(config);
  assert.equal(first.writable,false);
  assert.equal(existsSync(join(first.workspace,'live.sqlite')),false);
  assert.equal(existsSync(join(first.run,'candidate')),false);
  await assert.rejects(respond(first,{...finding,evidence:[{path:'live.sqlite',quote:'private'}]}),/Citation/);
  const next = await respond(first,finding);
  assert.equal((await respond(first,finding)).token,next.token);
  await assert.rejects(respond(first,plan),/requestHash/);
  const edit = join(next.workspace,'src/app.mjs');
  chmodSync(edit,0o644);
  const fixed = "import {readFileSync,writeFileSync} from 'node:fs';writeFileSync(process.env.CATALOG_DIR+'/catalog','test');console.log(JSON.stringify({gaps:JSON.parse(readFileSync(process.argv[2])).missing.length}))";
  writeFileSync(edit,fixed);
  await assert.rejects(respond(next,plan),/retained/);
  const implementation = await respond(next,plan);
  assert.equal(implementation.writable,true);
  await supervisedCommand(['apply-early',first.run]);
  assert.equal(readFileSync(join(implementation.workspace,'src/app.mjs'),'utf8'),fixed);
  const result = await respond(implementation,done);
  assert.equal(result.status,'implemented');
  execFileSync('git',['apply','--check','-p2',result.report.implemented.patch],{cwd:project});
  const checks = path=>JSON.parse(readFileSync(join(path,'result.json'))).results[0];
  assert.equal(checks(result.report.baselineReplay).actual.gaps,1);
  assert.equal(checks(result.report.verifiedInIsolation).actual.gaps,4);
  assert.match(readFileSync(join(project,'src/app.mjs'),'utf8'),/gaps:1/);
  assert.deepEqual(result.report.observedLive,[]);
});

test('supervised reservation waits, limits stages and links a blocked run to its retry',async t=>{
  const {config,project} = fixture(t,{limits:{sessions:1}});
  const first = await startSupervised(config);
  assert.equal((await respond(first,finding)).status,'blocked');
  const spec = JSON.parse(readFileSync(config));
  const gate = join(project,'reserve.mjs');
  writeFileSync(gate,"import {existsSync,writeFileSync} from 'node:fs';const p=new URL('./opened',import.meta.url);console.log(JSON.stringify(existsSync(p)?{allowed:true}:{allowed:false,nextEligibleAt:new Date().toISOString()}));writeFileSync(p,'1')");
  spec.limits={sessions:3,reserve:['{node}',gate]};
  spec.smokeCheck=['{node}','-e',"if(!process.env.CATALOG_DIR || require('fs').existsSync('.mnmx')) process.exit(1)"];
  writeFileSync(config,JSON.stringify(spec));
  const waiting = await startSupervised(config,{retry:first.run});
  assert.equal(waiting.status,'waiting');
  const review = await supervisedAction(waiting.run);
  const next = await respond(review,{...finding,gap:null,nextStep:null});
  assert.equal((await respond(next,{summary:'Clear',plan:[],goalProposals:[],acquire:null})).status,'no-action');
  const series = await supervisedCommand(['series',first.run,waiting.run]);
  assert.equal(series.runs[0].retriedBy[0].status,'no-action');
  const doctor = JSON.parse(execFileSync(process.execPath,[cli,'loop','doctor',config,'--smoke']));
  assert.equal(doctor.ok,true);
  assert.equal(doctor.smoke,'no-action');
  assert.equal(doctor.smokeCheck.passed,true);
  assert.equal(doctor.files['live.sqlite'],undefined);
});

test('scheduled wakes reuse the admitted slot and a driver finishes the same candidate unattended',async t=>{
  const {config,project} = fixture(t,{limits:{sessions:3}});
  const start = () => supervisedCommand(['start',config,'--supervised','--key','daily/2026-11-30']);
  const first = await start();
  const stateFile = join(first.run,'state.json');
  const original = readFileSync(stateFile,'utf8');
  const inspect = () => supervisedCommand(['doctor','--run',first.run]);
  const initial = await inspect();
  assert.equal(initial.stage,'review');
  assert.equal(initial.remainingSessions,2);
  assert.equal(initial.answerFile,join(first.run,'stages',first.token+'-answer.json'));
  assert.equal(readFileSync(stateFile,'utf8'),original);
  assert.equal((await start()).token, first.token);
  await assert.rejects(supervisedCommand(['start',config,'--supervised','--goal','other','--key','daily/2026-11-30']),/different inputs/);

  writeFileSync(initial.answerFile,JSON.stringify({requestHash:first.token,...finding}));
  const planStage = await supervisedCommand(['continue',first.run]);
  assert.equal(planStage.stage,'plan');
  assert.equal((await start()).token,planStage.token);
  const driver = join(project,'stage-driver.mjs');
  writeFileSync(driver,`#!/usr/bin/env node
import {readFileSync,writeFileSync,appendFileSync} from 'node:fs';
const request = JSON.parse(readFileSync(process.argv[2]));
appendFileSync(${JSON.stringify(join(project,'starts'))},request.stage+'\\n');
if (request.stage === 'implementation') {
  writeFileSync('src/app.mjs',"console.log(JSON.stringify({gaps:4}))");
}
console.log(JSON.stringify({requestHash:request.token,...(request.stage === 'plan' ? ${JSON.stringify(plan)} : ${JSON.stringify(done)})}));
`,{mode:0o755});
  const result = await supervisedCommand(['continue',first.run,'--driver',driver]);
  assert.equal(result.status,'implemented');
  assert.equal(result.report.receipt.independentTest,'passed');
  assert.equal(result.report.receipt.schedule.key,'daily/2026-11-30');
  assert.equal((await start()).status,'implemented');
  assert.equal((await supervisedCommand(['continue',first.run,'--driver',driver])).status,'implemented');
  assert.equal(readFileSync(join(project,'starts'),'utf8'),'plan\nimplementation\n');
  assert.equal((await inspect()).remainingSessions,0);
});

test('run doctor records rejected answers, and restarting a failed driver requires a corrected answer',async t=>{
  const {project,config} = fixture(t);
  const first = await startSupervised(config);
  const driver = join(project,'driver');
  writeFileSync(driver,'#!/bin/sh\nexit 6\n',{mode:0o755});
  const drive = ()=>supervisedCommand(['continue',first.run,'--driver',driver]);
  await assert.rejects(drive(),/Process failed/);
  writeFileSync(driver,'#!/bin/sh\nexit 0\n');
  await assert.rejects(drive(),/Previous stage driver/);
  const inspect = ()=>supervisedCommand(['doctor','--run',first.run]);
  assert.equal((await inspect()).driverExit,6);
  writeFileSync((await inspect()).answerFile,JSON.stringify({requestHash:first.token}));
  await assert.rejects(supervisedCommand(['continue',first.run]),/Invalid/);
  assert.match((await inspect()).reason,/Invalid/);
  writeFileSync((await inspect()).answerFile,JSON.stringify({requestHash:first.token,...finding}));
  assert.equal((await supervisedCommand(['continue',first.run])).stage,'plan');
});

test('a retained capture has zero request allowance and valid delivery resumes the same run',async t=>{
  const {config,project} = fixture(t);
  const next = await respond(await startSupervised(config),finding);
  const acquire = {source:'local archive',start:'2026-01-01',end:'2026-01-02',allowance:0};
  const request = value=>respond(next,{summary:'Read retained capture',acquire:{...acquire,allowance:value},plan:[],goalProposals:[]});
  for (const invalid of [-1,0.5]) await assert.rejects(request(invalid),/Invalid/);
  const paused = await request(0);
  assert.equal(paused.status,'awaiting-capture');
  const diagnosis = await supervisedCommand(['doctor','--run',next.run]);
  assert.equal(diagnosis.captureRequest.allowance,0);
  const delivery = {source:acquire.source,requestId:paused.captureRequest.id,fetchedAt:'2026-01-02',usageReceipt:'local ledger'};
  const file = join(project,'delivery.json');
  const supply = ()=>supervisedCommand(['supply-data',next.run,'--from',file,'--file',join(project,'retained.json')]);
  writeFileSync(file,JSON.stringify({...delivery,requestsUsed:1}));
  await assert.rejects(supply(),/allowance/);
  writeFileSync(file,JSON.stringify({...delivery,requestsUsed:0}));
  const continued = await supply();
  assert.equal(continued.stage,'plan');
  const capture = Object.values(continued.captures)[0];
  assert.equal(capture.requestsUsed,0);
  assert.equal(capture.sha256.length,64);
});

test('a simulation window waits for calendar bounds on the issued plan token',async t=>{
  const {config,project} = fixture(t);
  const stage = await respond(await startSupervised(config),finding);
  const acquire = {source:'colony census',windowNeeded:'Opening census through the first feeding window',allowance:0};
  const answer = {summary:'Collect matched steps',plan:[],goalProposals:[],acquire};
  for (const [start,end] of [
    ['completed step 0','final matched observation'], ['2026-02-29','2026-03-01'],
    ['2026-03-01T12:00:00','2026-03-02'], ['2026-01-02T01:00:00Z','2026-01-02T01:30:00+01:00'],
  ]) {
    await assert.rejects(respond(stage,{...answer,acquire:{source:acquire.source,allowance:0,start,end}}),/Invalid/);
  }
  const held = await respond(stage,answer);
  assert.equal(held.status,'awaiting-capture-window');
  assert.equal(held.captureRequest,undefined);
  assert.deepEqual((await respond(stage,answer)).captureWindow,acquire);
  const diagnosis = await supervisedCommand(['doctor','--run',stage.run]);
  const file = join(project,'window.json');
  const correct = fields=>{
    writeFileSync(file,JSON.stringify({...diagnosis.correction,...fields}));
    return supervisedCommand(['request-data',stage.run,'--from',file]);
  };
  await assert.rejects(correct({start:'2026-02-30',end:'2026-03-01'}),/real calendar date/);
  await assert.rejects(correct({start:'2024-02-29',end:'2024-02-29',source:'different'}),/only/);
  const next = await correct({start:'2024-02-29',end:'2024-02-29T01:00:00+01:00'});
  assert.equal(next.status,'awaiting-capture');
  assert.deepEqual((await correct({start:'2024-02-29',end:'2024-02-29T01:00:00+01:00'})).captureRequest,next.captureRequest);
  await assert.rejects(correct({start:'2024-02-29',end:'2024-03-01'}),/Conflicting/);
  assert.equal(next.captureRequest.source,acquire.source);
  assert.equal(next.captureRequest.allowance,0);
});

test('doctor diagnoses older blocked local acquisitions without altering their receipt',async t=>{
  const {project} = fixture(t);
  const run = join(project,'old-review');
  mkdirSync(join(run,'plan'),{recursive:true});
  const receipt = join(run,'receipt.json');
  const original = JSON.stringify({status:'blocked',reason:'A capture request needs one source, ordered dates and a positive request allowance',independentTest:'unknown'});
  writeFileSync(receipt,original);
  writeFileSync(join(run,'plan','response.json'),JSON.stringify({acquire:{source:'archive',allowance:0}}));
  const result = await supervisedCommand(['doctor','--run',run]);
  assert.equal(result.owner,'harness');
  assert.equal(result.evidence,realpathSync(join(run,'plan','response.json')));
  assert.equal(readFileSync(receipt,'utf8'),original);
});

test('an archived plan with prose dates can receive a bounded capture without reopening its review',async t=>{
  const {project} = fixture(t);
  const run = join(project,'history','run-retained');
  mkdirSync(join(run,'plan'),{recursive:true});
  const planRequest = {kind:'critique-plan',revision:'snapshot',reviews:[{goalId:'colony',revision:'snapshot',scope:{include:['census']}}]};
  const token = hash(JSON.stringify(planRequest));
  const proposal = {source:'matched colony archive',start:'Last matched completed step before the forage intervention',
    end:'End of the first larval feeding window',allowance:0};
  const response = JSON.stringify({requestHash:token,summary:'Collect the census',plan:[],goalProposals:[],acquire:proposal});
  const receipt = JSON.stringify({status:'blocked',reason:'A capture request needs one source, ordered dates and a nonnegative integer request allowance (zero for retained evidence)',independentTest:'unknown'});
  writeFileSync(join(run,'plan','request.json'),JSON.stringify({...planRequest,requestHash:token}));
  writeFileSync(join(run,'plan','response.json'),response);
  writeFileSync(join(run,'receipt.json'),receipt);
  const inspect = ()=>supervisedCommand(['doctor','--run',run]);
  const diagnosis = await inspect();
  assert.deepEqual(diagnosis.proposedCapture,proposal);
  const file = join(project,'confirmed.json');
  writeFileSync(file,JSON.stringify({...diagnosis.correction,start:'2026-01-01',end:'2026-01-01'}));
  const pending = await supervisedCommand(['request-data',run,'--from',file]);
  assert.deepEqual(pending.goals,['colony']);
  assert.equal(pending.request.allowance,0);
  assert.equal((await inspect()).status,'awaiting-capture');
  writeFileSync(file,JSON.stringify({requestId:pending.request.id,source:proposal.source,fetchedAt:'2026-01-01',requestsUsed:0,usageReceipt:'test fixture'}));
  await supervisedCommand(['supply-data',run,'--from',file,'--file',join(project,'retained.json')]);
  assert.equal((await inspect()).status,'capture-supplied');
  assert.equal(readFileSync(join(run,'receipt.json'),'utf8'),receipt);
  assert.equal(readFileSync(join(run,'plan','response.json'),'utf8'),response);
});

test('failed replay issues a repair and records the exact passing candidate',async t=>{
  const {config} = fixture(t);
  const review = await startSupervised(config);
  const planStage = await respond(review,finding);
  const build = await respond(planStage,plan);
  writeFileSync(join(build.workspace,'src/app.mjs'),"console.log(JSON.stringify({gaps:2}))");
  const repair = await respond(build,done);
  assert.equal(repair.stage,'repair');
  assert.equal(JSON.parse(readFileSync(join(repair.failure.checks,'result.json'))).passed,false);
  writeFileSync(join(repair.workspace,'src/app.mjs'),"console.log(JSON.stringify({gaps:4}))");
  const completed = await respond(repair,done);
  assert.equal(completed.status,'implemented');
  writeFileSync(join(build.workspace,'src/app.mjs'),'later edit');
  assert.match(readFileSync(join(completed.report.implemented.candidate,'src/app.mjs'),'utf8'),/gaps:4/);
});

test('an active maintenance goal offers a decision before editing the isolated bundle',async t=>{
  const {config,project} = fixture(t,{goal:'goals.maintain',replayCases:[],candidate:{include:['src','goals.json','retained.json']}});
  const defs = JSON.parse(readFileSync(join(project,'goals.json')));
  defs.push({...defs[0],id:'goals.maintain',statement:'Keep goals current'});
  writeFileSync(join(project,'goals.json'),JSON.stringify(defs));
  const review = await startSupervised(config);
  const next = await respond(review,finding);
  const action = {...plan.plan[0],goals:['goals.maintain']};
  const decision = await respond(next,{summary:'Revise',plan:[],goalProposals:[action],acquire:null});
  assert.equal(decision.stage,'goal-decision');
  assert.equal(decision.writable,false);
  const build = await respond(decision,{proposalIndex:0,affectedGoalIds:['quality'],reason:'Capture dimensions separately'});
  assert.equal(build.action.action,action.action);
  await assert.rejects(respond(build,done),/goal revisions disagree/);
  defs[0].statement = 'Capture missing dimensions separately';
  writeFileSync(join(build.workspace,'goals.json'),JSON.stringify(defs));
  assert.equal((await respond(build,done)).status,'implemented-unverified');
});

test('supervised handoffs keep inherited project direction pinned through decision and repair',async t=>{
  const {config,project} = fixture(t,{goal:'goals.maintain',candidate:{include:['src','goals.json','retained.json']}});
  const bundle = join(project,'goals.json');
  const local = JSON.parse(readFileSync(bundle));
  local[0].acceptance = {complete:'The retained response includes every gap.'};
  local.push({...local[0],id:'goals.maintain',statement:'Keep goals current',acceptance:{}});
  writeFileSync(bundle,JSON.stringify(local));
  const policy = join(project,'parent-policy.json');
  const parent = {...local[0],id:'parent.policy',statement:'Records require replay evidence.',
    measure:{demonstrated:true},hold:{max:0}};
  writeFileSync(policy,JSON.stringify(parent));
  const profile = join(project,'profile.mjs');
  writeFileSync(profile,`
import {readFileSync} from 'node:fs';
import {goal} from ${JSON.stringify(import.meta.resolve('@mnmx/engine'))};
import {composeProjectGoals} from ${JSON.stringify(import.meta.resolve('@mnmx/engine/project'))};
const read = path => JSON.parse(readFileSync(new URL(path, import.meta.url)));
const composed = composeProjectGoals([
  {project:'parent',goals:[goal(read('./parent-policy.json'))]},
  {project:'child',outcome:'quality',goals:read('./goals.json').map(spec=>goal(spec))},
]);
export default {...read('./config.json'),...composed,outcome:'quality'};
`);
  const review = await startSupervised(profile);
  assert.equal(review.stage,'review');
  assert.equal(review.goal.id,'goals.maintain');
  assert.equal(review.direction[0].goal.statement,parent.statement);
  assert.deepEqual(review.direction[0].goal.hold,{max:0});
  assert.equal(review.projectOutcome.id,'quality');
  assert.deepEqual(review.projectOutcome.acceptance,local[0].acceptance);
  writeFileSync(policy,JSON.stringify({...parent,statement:'A different policy.'}));
  const assertPinned = (handoff,stage,ids)=>{
    assert.equal(handoff.stage,stage);
    assert.match(handoff.instruction,/inherited direction/);
    assert.deepEqual(handoff.direction,review.direction);
    assert.deepEqual(handoff.projectGoals,review.projectGoals);
    assert.ok(handoff.projectGoals.some(g=>g.id==='quality'));
    assert.ok(handoff.projectGoals.some(g=>g.id==='goals.maintain'));
    assert.ok(JSON.parse(readFileSync(handoff.goalCatalog)).some(g=>g.id==='quality'));
    assert.deepEqual(handoff.projectOutcome,review.projectOutcome);
    assert.deepEqual(handoff.goals.map(g=>g.id).sort(),ids);
  };
  assertPinned(await supervisedAction(review.run),'review',['goals.maintain']);
  const next = await respond(review,finding);
  assertPinned(next,'plan',['goals.maintain']);
  const decision = await respond(next,{...plan,plan:[],goalProposals:[{...plan.plan[0],goals:['goals.maintain']}]});
  assertPinned(decision,'goal-decision',['goals.maintain']);
  const build = await respond(decision,{proposalIndex:0,affectedGoalIds:['quality'],reason:'Clarify retained gaps'});
  assertPinned(build,'implementation',['goals.maintain','quality']);
  local[0].statement = 'Capture all gaps from the retained response';
  writeFileSync(join(build.workspace,'goals.json'),JSON.stringify(local));
  const repair = await respond(build,done);
  assertPinned(repair,'repair',['goals.maintain','quality']);
  writeFileSync(join(repair.workspace,'src/app.mjs'),"console.log(JSON.stringify({gaps:4}))");
  assert.equal((await respond(repair,done)).status,'implemented');
  const report = await supervisedCommand(['series',review.run,'--live']);
  assert.equal(report.runs[0].status,'implemented');
  assert.equal(report.runs[0].application,undefined);
});

test('starting from a conventional Git profile snapshots only tracked working files',async t=>{
  const {config,project} = fixture(t);
  const spec = JSON.parse(readFileSync(config));
  delete spec.candidate;
  spec.replayCases=[];
  writeFileSync(join(project,'review.json'),JSON.stringify(spec));
  execFileSync('git',['init','--quiet'],{cwd:project});
  execFileSync('git',['add','src'],{cwd:project});
  const stage = JSON.parse(execFileSync(process.execPath,[cli,'loop','start','--supervised'],{cwd:project}));
  assert.deepEqual(Object.keys(JSON.parse(readFileSync(stage.manifest)).files),['src/app.mjs']);
  assert.equal(existsSync(join(stage.workspace,'live.sqlite')),false);
});

test('recheck isolates a pacing directory and appends an independent verdict without another handoff',async t=>{
  const {config,project} = fixture(t,{maxRepairs:0,verifierEnv:{PACING_DIR:'/original/live/pacing'},replayCases:[],
    loopCheck:['{node}','-e',"process.exit(require('fs').existsSync(process.env.PACING_DIR) && process.env.PACING_DIR.endsWith('scratch') ? 0 : 1)"]});
  const review = await startSupervised(config);
  const next = await respond(review,finding);
  const build = await respond(next,plan);
  writeFileSync(join(build.workspace,'src/app.mjs'),'// changed');
  assert.equal((await respond(build,done)).status,'blocked');
  const before = JSON.parse(readFileSync(join(build.run,'state.json')));
  writeFileSync(join(build.workspace,'src/app.mjs'),'unsubmitted edits');
  const checked = JSON.parse(execFileSync(process.execPath,[cli,'recheck',build.run,'--scratch-env','PACING_DIR'],{cwd:project}));
  assert.equal(checked.status,'implemented');
  const receipt = JSON.parse(readFileSync(join(build.run,'receipt.json')));
  assert.deepEqual(receipt.verificationHistory.map(v=>v.passed),[false,true]);
  assert.ok(receipt.verificationHistory.every(v=>v.candidateDigest===before.candidateDigest));
  assert.equal(receipt.checks[0].exitCode,0);
  assert.match(receipt.checks[0].environment.PACING_DIR,/scratch$/);
  assert.equal(checked.report.workload.sessions,before.sessions);
  writeFileSync(join(checked.report.implemented.candidate,'src/app.mjs'),'tampered');
  assert.throws(()=>execFileSync(process.execPath,[cli,'recheck',build.run],{stdio:'pipe'}),/candidate changed/);
});

test('planner waits for a bounded capture and distinguishes acquisition from eligibility',async t=>{
  const {config,project} = fixture(t);
  const review = await startSupervised(config);
  const next = await supervisedAction(review.run,{requestHash:review.token,...finding,assessments:[{claim:'Forecast was public before cutoff',status:'unknown',basis:'Publication time missing',evidence:[]}],evidence:[{artifactId:'source:retained.json',observation:'Four dimensions'}]},{inputTokens:100,cachedInputTokens:60,outputTokens:4});
  const retry = await respond(next,{...plan,plan:[{...plan.plan[0],evidenceIds:['source:absent']}]});
  assert.match(retry.instruction,/available evidence/);
  const acquire = {source:'weather archive',start:'2026-01-01',end:'2026-01-02',allowance:1};
  const paused = await respond(retry,{summary:'Need the archive',acquire,plan:[],goalProposals:[]});
  assert.equal(paused.status,'awaiting-capture');
  assert.equal(existsSync(join(next.run,'candidate')),false);
  const delivery = {requestId:paused.captureRequest.id,source:acquire.source,fetchedAt:'2026-01-03T00:00:00Z',requestsUsed:2,usageReceipt:'ledger-42'};
  const receipt = join(project,'delivery.json');
  const supply = ()=>supervisedCommand(['supply-data',next.run,'--from',receipt,'--file',join(project,'retained.json')]);
  writeFileSync(receipt,JSON.stringify(delivery));
  await assert.rejects(supply(),/allowance/);
  writeFileSync(receipt,JSON.stringify({...delivery,requestsUsed:1}));
  const ready = await supply();
  assert.equal((await supply()).token,ready.token);
  const [capture] = Object.values(ready.captures);
  assert.equal(capture.sha256.length,64);
  const build = await respond(ready,{...plan,plan:[{...plan.plan[0],evidenceIds:[capture.id]}]});
  writeFileSync(join(build.workspace,'src/app.mjs'),"console.log(JSON.stringify({gaps:4}))");
  const result = await respond(build,done);
  assert.ok(result.report.receipt.claims.some(c=>c.artifactId===capture.id && c.status==='passed'));
  assert.ok(result.report.receipt.claims.some(c=>c.claim==='Forecast was public before cutoff' && c.status==='unknown'));
  assert.equal(result.report.receipt.usage.total,null);
  assert.equal(result.report.receipt.usage.measured.cachedInputTokens,60);
});

test('plan citation errors pinpoint the entry and allow one fresh planning handoff', async t => {
  const {config,project} = fixture(t,{candidate:{include:['src','retained.json','example.txt']}});
  writeFileSync(join(project,'example.txt'),'A playtest observation.');
  const next = await respond(await startSupervised(config),finding);
  const id = next.artifacts.find(row => row.path === 'example.txt').id;
  assert.match(next.instruction,/copy each evidenceIds entry verbatim/);
  const proposal = {...plan.plan[0],evidenceIds:['source:retained.json','example.txt:14']};
  const retry = await respond(next,{...plan,goalProposals:[proposal]});
  assert.equal(retry.stage,'plan');
  assert.notEqual(retry.token,next.token);
  assert.deepEqual(retry.correction.rejected.goalProposals,[proposal]);
  assert.match(retry.instruction,
    /goalProposals\[0\]\.evidenceIds\[1\].*"example\.txt:14".*"source:example\.txt"/);
  proposal.evidenceIds[1] = id;
  const build = await respond(retry,{...plan,goalProposals:[proposal]});
  assert.equal(build.stage,'implementation');
});

test('a second unregistered plan citation stops before implementation', async t => {
  const {config} = fixture(t);
  const next = await respond(await startSupervised(config),finding);
  const invalid = {...plan,plan:[{...plan.plan[0],evidenceIds:['source:missing/retained.json']}]};
  const retry = await respond(next,invalid);
  const end = await respond(retry,invalid);
  assert.equal(end.status,'blocked');
  assert.match(end.reason,/not a registered artifact/);
  assert.equal(existsSync(join(next.run,'candidate')),false);
});

const build = async (config,change) => {
  const review = await startSupervised(config);
  const next = await respond(review,finding);
  const stage = await respond(next,plan);
  writeFileSync(join(stage.workspace,'src/app.mjs'),change);
  return respond(stage,done);
};

test('a check that cannot run on the unchanged project blocks the run without spending repairs',async t=>{
  const {config} = fixture(t,{replayCases:[],maxRepairs:2,loopCheck:['{node}','../outside/check.mjs']});
  const result = await build(config,'// changed');
  assert.equal(result.status,'blocked');
  assert.equal(result.report.workload.repairs,0);
  assert.equal(result.report.workload.sessions,3);
  assert.match(result.reason,/check .*outside\/check\.mjs fails on the unchanged project \(exit 1\).*configuration problem/);
  const state = JSON.parse(readFileSync(join(result.run,'state.json')));
  assert.equal(state.baselineCheck.passed,false);
  const doctor = await supervisedCommand(['doctor',config]);
  assert.equal(doctor.checks.verification,false);
  assert.match(doctor.verificationReason,/fails on the unchanged project/);
});

test('a failing check that works on the unchanged project still sends the builder to repair',async t=>{
  const {config} = fixture(t,{replayCases:[],loopCheck:['{node}','-e',"process.exit(require('fs').readFileSync('src/app.mjs','utf8').includes('good') ? 0 : 1)"]});
  writeFileSync(join(config,'../src/app.mjs'),'// gaps:1 good');
  const result = await build(config,'// bad');
  assert.equal(result.stage,'repair');
  assert.equal(result.status,'pending');
});

test('a change with no independent check ends implemented-unverified',async t=>{
  const {config} = fixture(t,{replayCases:[]});
  const result = await build(config,'// changed');
  assert.equal(result.status,'implemented-unverified');
  assert.equal(result.report.verifiedInIsolation,null);
  assert.ok(result.report.unresolved.includes('No independent verification command or replay case was configured.'));
  assert.equal(JSON.parse(readFileSync(join(result.run,'receipt.json'))).independentTest,'unknown');
});

test('the result gives a command that applies the patch from the project or its repository',async t=>{
  for (const repo of [true,false]) {
    const {config,project} = fixture(t,{replayCases:[]},repo);
    const result = await build(config,'// changed');
    const {argv,command} = result.report.apply;
    assert.equal(command.startsWith('git '),true);
    if (repo) assert.ok(argv.includes('--directory=sub'));
    execFileSync(argv[0],argv.slice(1),{cwd:tmpdir()});
    assert.equal(readFileSync(join(project,'src/app.mjs'),'utf8'),'// changed');
  }
});

test('review answers name the criterion that has neither evidence nor an open question',async t=>{
  const {config} = fixture(t);
  const goals = JSON.parse(readFileSync(join(config,'../goals.json')));
  goals[0].acceptance = {works:'It works',holds:'It holds'};
  writeFileSync(join(config,'../goals.json'),JSON.stringify(goals));
  const review = await startSupervised(config);
  const none = {demonstrated:null,unverified:null,build:null,evidence:[]};
  await assert.rejects(respond(review,{...finding,criteria:{works:{...none,unverified:'Unchecked'},holds:none}}),/Criterion holds: give either demonstrated with evidence or an unverified question/);
  await assert.rejects(respond(review,{...finding,criteria:{works:{...none,demonstrated:'Seen'},holds:{...none,unverified:'Unchecked'}}}),/Criterion works: a demonstrated or build claim needs at least one evidence citation/);
  assert.match(JSON.stringify(review.responseSchema),/Every criterion needs either demonstrated/);
});
