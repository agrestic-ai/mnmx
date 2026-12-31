import assert from 'node:assert/strict';
import {test} from 'node:test';
import {hash,manifest} from '../src/storage.mjs';
import {chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, statSync, symlinkSync, utimesSync, writeFileSync} from 'node:fs';
import {hostname,tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync,spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {recheckSupervised,startSupervised,supervisedAction,supervisedCommand} from '../src/supervised.mjs';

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
    replayCases:[{id:'gaps',input:'retained.json',command:['{node}','src/app.mjs','{input}'],assert:{gaps:4}}],acceptanceReview:false,...extra});
  return {config,project};
}

const finding = {assessments:[],summary:'Missing gaps',evidence:[{path:'src/app.mjs',quote:'gaps:1'}],gap:'Grouped gaps',nextStep:'Count each gap',readyToPlan:true};
const plan = {acquire:null,summary:'Fix',plan:[{action:'Count gaps',contract:'Retained response',claim:'Four gaps survive',evidenceIds:['source:retained.json'],goals:['quality'],rationale:'Preserve facts',tradeoff:null,verify:'Replay'}],goalProposals:[]};
const done = {summary:'Changed parser',verified:true,verification:'Run case'};
const respond = (s,body)=>supervisedAction(s.run,{requestHash:s.token,...body});

test('reconstruction commands direct a supervised review to read-only inspection',async t=>{
  const {config}=fixture(t);
  const {run}=await startSupervised(config);
  const before=manifest(run);
  const cliRun=(...args)=>spawnSync(process.execPath,[cli,...args,run],{encoding:'utf8'});
  for(const command of ['resume','status','abort','report']){
    const result=cliRun(command);
    assert.equal(result.status,2);
    assert.deepEqual(manifest(run),before,command);
    assert.equal(result.stdout,'');
    assert.match(result.stderr.trim(),/^Error: .*supervised.*mnmx-harness loop doctor --run RUN.*$/);
    assert.equal(existsSync(join(run,'.lock')),false);
  }
  const json=cliRun('--json','resume');
  assert.equal(json.status,2);
  assert.equal(json.stderr,'');
  const events=json.stdout.trim().split('\n').map(line=>JSON.parse(line));
  assert.deepEqual(events.map(e=>e.type),['started','error']);
  assert.match(events[1].error,/loop doctor --run RUN/);
  const inspected=cliRun('loop','doctor','--run');
  assert.equal(inspected.status,0);
  assert.equal(JSON.parse(inspected.stdout).stage,'review');
  assert.deepEqual(manifest(run),before);
});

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

test('run doctor records rejected answers, and a failed driver attempt can be retried or answered by hand',async t=>{
  const {project,config} = fixture(t);
  const first = await startSupervised(config);
  const driver = join(project,'driver');
  writeFileSync(driver,'#!/bin/sh\nexit 6\n',{mode:0o755});
  const drive = ()=>supervisedCommand(['continue',first.run,'--driver',driver]);
  await assert.rejects(drive(),/Process failed/);
  writeFileSync(driver,'#!/bin/sh\nexit 0\n');
  await assert.rejects(drive(),/did not print one JSON answer/);
  const inspect = ()=>supervisedCommand(['doctor','--run',first.run]);
  assert.equal((await inspect()).driverExit,0);
  assert.equal((await inspect()).driverAttempts,2);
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
  assert.equal((await supervisedCommand(['doctor',config])).checks.verification,true);
  const doctor = await supervisedCommand(['doctor',config,'--check']);
  assert.equal(doctor.checks.verification,false);
  assert.match(doctor.verificationReason,/fails on the unchanged project/);
});

test('doctor names a check program that it cannot find',async t=>{
  const {config} = fixture(t,{replayCases:[],loopCheck:['mnmx-no-such-program','-q']});
  const file = realpathSync(config);
  for (const options of [[],['--check']]) {
    const doctor = await supervisedCommand(['doctor',config,...options]);
    assert.deepEqual([doctor.ok,doctor.checks.verification],[false,false]);
    assert.equal(doctor.verificationReason,'The program "mnmx-no-such-program" in "loopCheck" was not found or cannot run. Install it, or correct "loopCheck" in '+file+'.');
  }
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

const nodeDriver = (project,body,mode=0o755) => {
  const file = join(project,'driver-'+Math.random().toString(36).slice(2)+'.mjs');
  writeFileSync(file,'#!/usr/bin/env node\nimport {readFileSync,writeFileSync} from "node:fs";\nconst request = process.argv[2] && JSON.parse(readFileSync(process.argv[2]));\n'+body,{mode});
  return file;
};
const usage = {inputTokens:10,cachedInputTokens:2,outputTokens:3};
const state = run => JSON.parse(readFileSync(join(run,'state.json')));

test('a driver that cannot launch can be retried; a rejected answer gets one more attempt with its usage and author recorded',async t=>{
  const {config,project} = fixture(t,{maxRepairs:0,limits:{clock:'first-answer'}});
  const goals = JSON.parse(readFileSync(join(project,'goals.json')));
  goals[0].acceptance = {works:'It works'};
  writeFileSync(join(project,'goals.json'),JSON.stringify(goals));
  const first = await startSupervised(config);
  assert.equal(first.remainingMs,3600000);
  assert.equal(state(first.run).deadline,undefined);
  const driver = nodeDriver(project,`
const none = {demonstrated:null,unverified:null,build:null,evidence:[]};
const answers = {
  review: request.rejection ? {...${JSON.stringify(finding)},criteria:{works:{...none,unverified:'Unchecked'}}}
    : {...${JSON.stringify(finding)},criteria:{works:{...none,demonstrated:'Seen'}}},
  plan: ${JSON.stringify(plan)},
  implementation: ${JSON.stringify(done)},
};
if (request.stage === 'implementation') writeFileSync('src/app.mjs','console.log(JSON.stringify({gaps:4}))');
console.log(JSON.stringify({requestHash:request.token,...answers[request.stage],usage:${JSON.stringify(usage)}}));
`,0o644);
  const drive = ()=>supervisedCommand(['continue',first.run,'--driver',driver]);
  await assert.rejects(drive(),/EACCES|Process failed/);
  await assert.rejects(drive(),/EACCES|Process failed/);
  assert.equal((await supervisedCommand(['doctor','--run',first.run])).driverAttempts,2);
  chmodSync(driver,0o755);
  const result = await drive();
  assert.equal(result.status,'implemented');
  const s = state(first.run);
  assert.ok(s.deadline > Date.now());
  assert.equal(existsSync(join(first.run,'stages',first.token+'-driver')),true);
  assert.equal(existsSync(join(first.run,'stages',first.token+'-driver-3')),true);
  const request = JSON.parse(readFileSync(join(first.run,'stages',s.stageUsage[1].token+'.json')));
  assert.match(request.rejection,/needs at least one evidence citation/);
  assert.equal(request.stage,'review');
  assert.ok(request.remainingMs <= 3600000);
  assert.deepEqual(s.stageUsage.map(u=>u.answeredBy),[undefined,'driver','driver','driver']);
  assert.deepEqual(result.report.receipt.usage.measured,{inputTokens:40,cachedInputTokens:8,outputTokens:12});
  assert.deepEqual(result.report.receipt.usage.total,{inputTokens:40,cachedInputTokens:8,outputTokens:12});
  assert.equal(result.report.receipt.independence,'separate');
  assert.equal(result.report.unresolved.some(u=>/same agent/.test(u)),false);
});

test('a second rejected driver answer fails the stage, and a session-answered run is unseparated',async t=>{
  const {config,project} = fixture(t);
  const first = await startSupervised(config);
  const driver = nodeDriver(project,'console.log(JSON.stringify({requestHash:request.token}));');
  await assert.rejects(supervisedCommand(['continue',first.run,'--driver',driver]),/Invalid/);
  assert.equal(state(first.run).sessions,2);
  const next = await supervisedAction(first.run,{requestHash:state(first.run).token,...finding});
  const build = await respond(next,plan);
  writeFileSync(join(build.workspace,'src/app.mjs'),"console.log(JSON.stringify({gaps:4}))");
  const result = await respond(build,done);
  assert.equal(result.report.receipt.independence,'unseparated');
  assert.ok(result.report.unresolved.includes('Review and build may have been answered by the same agent.'));
});

test('apply checks the whole path before changing another file, then retries the same candidate',async t=>{
  const {config,project}=fixture(t,{replayCases:[],loopCheck:['{node}','src/app.mjs']});
  const review=await startSupervised(config);
  const stage=await respond(await respond(review,finding),plan);
  const module='src/messages/en.mjs';
  mkdirSync(join(stage.workspace,'src/messages'));
  writeFileSync(join(stage.workspace,module),'export default 4');
  mkdirSync(join(stage.workspace,'src/messages/labels'));
  writeFileSync(join(stage.workspace,'src/messages/labels/en.txt'),'Ready');
  writeFileSync(join(stage.workspace,'src/app.mjs'),"import gaps from './messages/en.mjs'; console.log(gaps)");
  const result=await respond(stage,done);
  assert.equal(result.status,'implemented');
  const apply=()=>supervisedCommand(['apply',result.run]);
  const app=join(project,'src/app.mjs'), parent=join(project,'src/messages');
  const original=readFileSync(app,'utf8');
  const refused=async path=>{
    const result=await apply();
    assert.deepEqual([result.ok,result.differing],[false,[path]]);
    assert.equal(readFileSync(app,'utf8'),original);
    assert.equal(state(result.run).landed,undefined);
  };
  writeFileSync(parent,'local notes');
  await refused('src/messages');
  assert.equal(readFileSync(parent,'utf8'),'local notes');
  rmSync(parent);
  mkdirSync(parent);
  writeFileSync(join(project,module),'local edit');
  await refused(module);
  rmSync(join(project,module));
  writeFileSync(join(parent,'notes.txt'),'keep');
  assert.equal((await apply()).ok,true);
  assert.equal((await apply()).alreadyApplied,true);
  assert.equal(readFileSync(join(parent,'notes.txt'),'utf8'),'keep');
  assert.equal(readFileSync(join(project,module),'utf8'),'export default 4');
  assert.equal(readFileSync(join(project,'src/messages/labels/en.txt'),'utf8'),'Ready');
});

test('apply refuses links at the destination or its parent even when the content matches',async t=>{
  const {config,project}=fixture(t,{replayCases:[]});
  const result=await build(config,'// changed');
  const app=join(project,'src/app.mjs'), local=join(project,'local');
  mkdirSync(local);
  const other=join(local,'app.mjs');
  writeFileSync(other,readFileSync(app));
  rmSync(app);
  for (const [link,target,name] of [[app,other,'src/app.mjs'],[join(project,'src'),local,'src']]) {
    rmSync(link,{force:true,recursive:true});
    symlinkSync(target,link);
    const rejected=await supervisedCommand(['apply',result.run]);
    assert.deepEqual([rejected.ok,rejected.differing],[false,[name]]);
    assert.match(readFileSync(other,'utf8'),/gaps:1/);
    assert.equal(state(result.run).landed,undefined);
  }
});

test('apply can replace an unchanged file with a directory and recognize the result on retry',async t=>{
  const {config,project}=fixture(t,{replayCases:[]});
  const parent=join(project,'src/messages');
  writeFileSync(parent,'one language');
  const review=await startSupervised(config);
  const stage=await respond(await respond(review,finding),plan);
  const dir=join(stage.workspace,'src/messages');
  rmSync(dir);
  mkdirSync(dir);
  writeFileSync(join(dir,'en.txt'),'English');
  const result=await respond(stage,done);
  const apply=()=>supervisedCommand(['apply',result.run]);
  writeFileSync(parent,'local notes');
  assert.deepEqual((await apply()).differing,['src/messages']);
  assert.equal(readFileSync(parent,'utf8'),'local notes');
  writeFileSync(parent,'one language');
  assert.equal((await apply()).ok,true);
  assert.equal(readFileSync(join(parent,'en.txt'),'utf8'),'English');
  assert.equal((await apply()).alreadyApplied,true);
});

test('apply refuses a local mode change before any write and rechecks modes on retry', {skip:process.platform === 'win32'}, async t=>{
  const {project,config}=fixture(t,{replayCases:[],loopCheck:['{node}','src/app.mjs']});
  const file='src/app.mjs', app=join(project,file), extra=join(project,'src/added.txt');
  chmodSync(app,0o644);
  const stage=await respond(await respond(await startSupervised(config),finding),plan);
  writeFileSync(join(stage.workspace,'src/added.txt'),'added first');
  writeFileSync(join(stage.workspace,file),fixedApp);
  chmodSync(join(stage.workspace,file),0o750);
  const result=await respond(stage,done);
  const apply=()=>supervisedCommand(['apply',result.run]);
  chmodSync(app,0o755);
  assert.deepEqual((await apply()).differing,[file]);
  assert.equal(existsSync(extra),false);
  assert.equal(state(result.run).landed,undefined);
  assert.match(readFileSync(app,'utf8'),/gaps:1/);
  assert.equal(statSync(app).mode & 0o777,0o755);
  chmodSync(app,0o644);
  const {landed}=await apply();
  assert.equal(readFileSync(app,'utf8'),fixedApp);
  assert.equal(statSync(app).mode & 0o777,0o750);
  assert.equal((await apply()).alreadyApplied,true);
  chmodSync(app,0o700);
  const retry=await apply();
  assert.equal(retry.ok,false);
  assert.ok(retry.differing.includes(file));
  assert.deepEqual(state(result.run).landed,landed);
  assert.equal(statSync(app).mode & 0o777,0o700);
});

test('land checks the Git executable bit on a mode-only candidate', {skip:process.platform === 'win32'}, async t=>{
  const {project,config}=fixture(t,{replayCases:[],loopCheck:['{node}','src/app.mjs']},true);
  const file='src/app.mjs';
  chmodSync(join(project,file),0o644);
  const stage=await respond(await respond(await startSupervised(config),finding),plan);
  chmodSync(join(stage.workspace,file),0o750);
  const result=await respond(stage,done);
  const git=(...args)=>execFileSync('git',args,{cwd:project,encoding:'utf8'}).trim();
  const check=async flag=>{
    git('add','--chmod='+flag,file);
    const sha=git('-c','user.name=t','-c','user.email=t@example.invalid','commit-tree',git('write-tree'),'-m','Check mode');
    return supervisedCommand(['land',result.run,'--commit',sha]);
  };
  const wrong=await check('-x');
  assert.deepEqual([wrong.matches,wrong.amended],[false,[file]]);
  const exact=await check('+x');
  assert.deepEqual([exact.matches,exact.amended],[true,[]]);
});

test('apply lands the candidate once over the baseline, and land records whether the commit matches it',async t=>{
  const {config,project} = fixture(t,{replayCases:[]},true);
  const top = join(project,'..');
  const result = await build(config,'// changed');
  const src = join(project,'src/app.mjs');
  const copy = mkdtempSync(join(tmpdir(),'mnmx-apply-'));
  t.after(()=>rmSync(copy,{recursive:true,force:true}));
  cpSync(project,copy,{recursive:true});
  const applied = await supervisedCommand(['apply',result.run]);
  assert.deepEqual(applied.applied.modified,['src/app.mjs']);
  assert.equal(readFileSync(src,'utf8'),'// changed');
  assert.equal(applied.landed.files[0],'src/app.mjs');
  const again = JSON.parse(execFileSync(process.execPath,[cli,'loop','apply',result.run]));
  assert.equal(again.alreadyApplied,true);
  assert.equal(again.landed.at,applied.landed.at);
  writeFileSync(src,'// edited since');
  const refused = await supervisedCommand(['apply',result.run]);
  assert.deepEqual([refused.ok,refused.differing],[false,['src/app.mjs']]);
  assert.equal(readFileSync(src,'utf8'),'// edited since');
  assert.equal((await supervisedCommand(['apply',result.run,'--to',copy])).ok,true);
  assert.equal(readFileSync(join(copy,'src/app.mjs'),'utf8'),'// changed');
  const commit = message => {
    execFileSync('git',['add','sub/src'],{cwd:top});
    execFileSync('git',['-c','user.name=t','-c','user.email=t@example.com','commit','-qm',message],{cwd:top});
    return execFileSync('git',['rev-parse','HEAD'],{cwd:top,encoding:'utf8'}).trim();
  };
  writeFileSync(src,'// changed');
  const exact = await supervisedCommand(['land',result.run,'--commit',commit('Exact')]);
  assert.deepEqual([exact.matches,exact.amended],[true,[]]);
  writeFileSync(src,'// amended');
  const sha = commit('Amended');
  const amended = await supervisedCommand(['land',result.run,'--commit',sha]);
  assert.deepEqual([amended.matches,amended.amended,amended.commit],[false,['src/app.mjs'],sha]);
  const receipt = JSON.parse(readFileSync(join(result.run,'receipt.json')));
  assert.deepEqual([receipt.landed.commit,receipt.landed.matches,receipt.landed.files],[sha,false,['src/app.mjs']]);
  assert.equal(state(result.run).report.landed.commit,sha);
  await assert.rejects(supervisedCommand(['land',result.run,'--commit=-bad']),/commit SHA/);
});

test('prune removes the bulky copies of old finished runs and leaves open runs and evidence',async t=>{
  const {config,project} = fixture(t,{replayCases:[],loopCheck:['{node}','-e','process.exit(0)']});
  const done = await build(config,'// changed');
  const open = await startSupervised(config);
  const old = new Date(Date.now()-30*864e5);
  for (const run of [done.run,open.run]) utimesSync(join(run,'state.json'),old,old);
  const check = join(done.report.checks,'verification');
  assert.equal(existsSync(join(check,'workspace')),true);
  assert.equal((await supervisedCommand(['prune','--project',project,'--keep-days','60'])).runs,0);
  const freed = await supervisedCommand(['prune','--project',project]);
  assert.equal(freed.runs,1);
  assert.ok(freed.freedBytes > 0);
  for (const name of ['inspection','candidate','scratch']) assert.equal(existsSync(join(done.run,name)),false);
  assert.equal(existsSync(join(check,'workspace')),false);
  assert.equal(existsSync(join(check,'stdout.log')),true);
  for (const name of ['state.json','manifest.json','candidate.patch','baseline']) assert.equal(existsSync(join(done.run,name)),true);
  assert.equal(existsSync(join(open.run,'inspection')),true);
  assert.equal((await recheckSupervised(done.run)).status,'implemented');
});

test('a template names every required field of the open stage and does not validate until filled',async t=>{
  const {config,project} = fixture(t);
  const goals = JSON.parse(readFileSync(join(project,'goals.json')));
  goals[0].acceptance = {works:'It works'};
  writeFileSync(join(project,'goals.json'),JSON.stringify(goals));
  const review = await startSupervised(config);
  const hints = [];
  t.mock.method(console,'error',text=>hints.push(text));
  const template = await supervisedCommand(['template',review.run]);
  assert.equal(template.requestHash,review.token);
  assert.deepEqual(Object.keys(template),Object.keys(review.responseSchema.properties));
  assert.deepEqual(template.criteria.works,{demonstrated:null,unverified:null,build:null,evidence:[]});
  assert.match(hints.join('\n'),/criteria\.works\.demonstrated: The claim the cited evidence supports/);
  await assert.rejects(supervisedAction(review.run,template),/Invalid|Missing/);
  const next = await respond(review,{...finding,criteria:{works:{...template.criteria.works,unverified:'Unchecked'}}});
  assert.equal((await supervisedCommand(['template',next.run])).acquire,null);
  await assert.rejects(supervisedCommand(['template',await realpathSync(join(next.run,'baseline'))]),/ENOENT/);
});

test('doctor runs the driver in probe mode and reports why it cannot answer',async t=>{
  const {config,project} = fixture(t);
  const probe = body => nodeDriver(project,body);
  const ok = await supervisedCommand(['doctor',config,'--driver',probe("if (process.env.MNMX_DRIVER_PROBE !== '1' || process.argv.length !== 2 || process.cwd() !== "+JSON.stringify(realpathSync(project))+") process.exit(3);")]);
  assert.equal(ok.checks.driver,true);
  const bad = await supervisedCommand(['doctor',config,'--driver',probe("console.error('claude: not logged in');process.exit(1);")]);
  assert.deepEqual([bad.ok,bad.checks.driver,bad.driverReason],[false,false,'claude: not logged in']);
});

test('a project folder ignored by an enclosing repository is named in the start and doctor errors',async t=>{
  const {config,project} = fixture(t,{candidate:{include:['src']},replayCases:[]},true);
  const top = realpathSync(join(project,'..'));
  writeFileSync(join(top,'.gitignore'),'sub/\n');
  await assert.rejects(startSupervised(config),error=>error.message.includes(top) && /ignored by the Git repository/.test(error.message));
  const doctor = await supervisedCommand(['doctor',config]);
  assert.deepEqual([doctor.ok,doctor.ignoredBy,doctor.checks.files],[false,top,false]);
  assert.match(doctor.filesReason,/ignored by the Git repository/);
});

const accepted = {accepted:true,findings:[],unverified:[]};
const complaint = {accepted:false,findings:[{criterion:null,problem:'The output lost its label',evidence:[{artifactId:'candidate:src/app.mjs',observation:'prints only the count'}]}],unverified:[]};
const fixedApp = "console.log(JSON.stringify({gaps:4}))";
const toAcceptance = async (config,change = fixedApp,body = plan) => {
  const next = await respond(await startSupervised(config),finding);
  const stage = await respond(next,body);
  writeFileSync(join(stage.workspace,'src/app.mjs'),change);
  return {stage,review:await respond(stage,done)};
};

test('acceptance reads the built candidate against the goal, sends findings to a repair and runs again',async t=>{
  const {config} = fixture(t,{acceptanceReview:true,maxRepairs:1});
  const {review} = await toAcceptance(config);
  assert.equal(review.stage,'acceptance');
  assert.equal(review.writable,false);
  assert.equal(review.workspace,join(review.run,'acceptance'));
  assert.equal(readFileSync(join(review.workspace,'src/app.mjs'),'utf8'),fixedApp);
  assert.equal(review.goalCriteria[0].id,'quality');
  assert.equal(review.action.action,'Count gaps');
  assert.equal(review.candidate.checks.passed,true);
  assert.equal(readFileSync(review.candidate.patch,'utf8').includes('gaps:4'),true);
  assert.equal(review.artifacts.find(a => a.path === 'src/app.mjs').id,'candidate:src/app.mjs');
  assert.match(review.instruction,/every criterion/);
  await assert.rejects(respond(review,{...complaint,accepted:true}),/no findings/);
  await assert.rejects(respond(review,{...accepted,accepted:false}),/at least one finding/);
  await assert.rejects(respond(review,{...complaint,findings:[{...complaint.findings[0],evidence:[{path:'src/app.mjs',quote:'absent'}]}]}),/Citation/);
  const repair = await respond(review,complaint);
  assert.equal(repair.stage,'repair');
  assert.equal(repair.failure.acceptance.findings[0].evidence[0].path,'src/app.mjs');
  writeFileSync(join(repair.workspace,'src/app.mjs'),"console.log(JSON.stringify({gaps:4,label:1}))");
  const again = await respond(repair,done);
  assert.equal(again.stage,'acceptance');
  const result = await respond(again,{...accepted,unverified:['Phone layout was not checked']});
  assert.equal(result.status,'implemented');
  assert.equal(result.report.workload.sessions,6);
  assert.equal(result.report.receipt.acceptance.accepted,true);
  assert.equal(JSON.parse(readFileSync(join(result.run,'receipt.json'))).acceptance.ran,true);
  assert.ok(result.report.unresolved.includes('Phone layout was not checked'));
  assert.equal(state(result.run).maxSessions,7);
});

test('acceptance findings that outlast the repair limit block the run and stay in the report',async t=>{
  const {config} = fixture(t,{acceptanceReview:true,maxRepairs:0});
  const {review} = await toAcceptance(config);
  const result = await respond(review,complaint);
  assert.equal(result.status,'blocked');
  assert.equal(result.reason,'Acceptance review found problems; repair limit reached');
  assert.equal(result.report.acceptance.findings[0].problem,'The output lost its label');
  assert.equal(result.report.implemented,null);
});

test('a profile can skip acceptance and the receipt says so',async t=>{
  const {config} = fixture(t);
  const result = await build(config,fixedApp);
  assert.equal(result.status,'implemented');
  assert.equal(result.report.receipt.acceptance.ran,false);
  assert.ok(result.report.unresolved.includes('No review of the candidate against the goal was run.'));
  assert.equal(state(result.run).maxSessions,6);
  await assert.rejects(startSupervised(fixture(t,{acceptanceReview:'no'}).config),/Invalid acceptanceReview/);
  const doctor = await supervisedCommand(['doctor',fixture(t,{acceptanceReview:true}).config]);
  assert.equal(doctor.stageEstimate.maximum,1+2+0+2+3);
});

test('a driver answers the acceptance stage and independence covers it',async t=>{
  const {config,project} = fixture(t,{acceptanceReview:true});
  const first = await startSupervised(config);
  const driver = nodeDriver(project,`
const answers = {review:${JSON.stringify(finding)},plan:${JSON.stringify(plan)},implementation:${JSON.stringify(done)},acceptance:${JSON.stringify(accepted)}};
if (request.stage === 'implementation') writeFileSync('src/app.mjs',${JSON.stringify(fixedApp)});
console.log(JSON.stringify({requestHash:request.token,...answers[request.stage]}));
`);
  const result = await supervisedCommand(['continue',first.run,'--driver',driver]);
  assert.equal(result.status,'implemented');
  assert.deepEqual(state(first.run).stageUsage.map(u=>u.stage),['review','plan','implementation','acceptance']);
  assert.equal(result.report.receipt.independence,'separate');
  assert.equal((await supervisedCommand(['doctor','--run',first.run])).remainingSessions,5);
});

test('a plan check must fail before the change and pass after it',async t=>{
  const exits = body => ['{node}','-e',body];
  const wants = "process.exit(require('fs').readFileSync('src/app.mjs','utf8').includes('gaps:4') ? 0 : 1)";
  const withCheck = check => ({...plan,plan:[{...plan.plan[0],check}]});
  const {config} = fixture(t);
  const confirmed = await build2(config,withCheck({command:exits(wants)}));
  assert.equal(confirmed.status,'implemented');
  const [row] = confirmed.report.receipt.planChecks;
  assert.deepEqual([row.status,row.expectBefore,row.before.passed,row.after.passed],['confirmed','fail',false,true]);
  assert.equal(confirmed.report.unresolved.some(u => /plan check/.test(u)),false);

  const vacuous = await build2(config,withCheck({command:exits('process.exit(0)')}));
  assert.equal(vacuous.status,'implemented');
  assert.equal(vacuous.report.receipt.planChecks[0].status,'not-distinguishing');
  assert.ok(vacuous.report.unresolved.some(u => /also passed on the unchanged project/.test(u)));

  const guard = await build2(config,withCheck({command:exits('process.exit(0)'),expectBefore:'pass'}));
  assert.equal(guard.report.receipt.planChecks[0].status,'confirmed');

  const broken = fixture(t,{maxRepairs:1});
  const failing = await build2(broken.config,withCheck({command:exits('process.exit(1)')}));
  assert.equal(failing.stage,'repair');
  assert.equal(failing.failure.planChecks[0].status,'failed');
  const blocked = await respond(failing,done);
  assert.equal(blocked.status,'blocked');
  assert.equal(blocked.reason,'A plan check failed on the candidate; repair limit reached');
  // The replay baseline, one cached plan baseline and one plan check per candidate.
  assert.equal(readdirSync(blocked.run).filter(n => n.startsWith('baseline-check-')).length,4);
  assert.equal(Object.keys(state(blocked.run).planBaselines).length,1);

  const next = await respond(await startSupervised(config),finding);
  await assert.rejects(respond(next,withCheck({command:['{node}','{input}']})),/placeholders/);
  await assert.rejects(respond(next,withCheck({command:[]})),/Missing entries/);
  await assert.rejects(respond(next,withCheck({command:exits('0'),expectBefore:'maybe'})),/Invalid/);
  assert.match(next.instruction,/may carry a check/);
});

async function build2(config,body) {
  const next = await respond(await startSupervised(config),finding);
  const stage = await respond(next,body);
  writeFileSync(join(stage.workspace,'src/app.mjs'),fixedApp);
  return respond(stage,done);
}

function twoGoals(t,extra={}) {
  const f = fixture(t,extra);
  writeFileSync(join(f.project,'goals.json'),JSON.stringify(['alpha','beta','gamma'].map(id=>({id,statement:id+' holds',owner:'role:maintainer',nextReview:{on:'change'},critique:'Does '+id+' hold?'}))));
  return f;
}
const fakeRun = (project,name,state) => {
  const dir = join(project,'.mnmx','supervised',name);
  mkdirSync(dir,{recursive:true});
  writeFileSync(join(dir,'state.json'),typeof state === 'string' ? state : JSON.stringify(state));
  return dir;
};

test('goal selection ranks never-reviewed goals first, then the longest since review, and a fixed goal still goes first',async t=>{
  const {config,project} = twoGoals(t);
  const state = (goalId,startedAt,extra={}) => ({status:'blocked',startedAt,reviews:[{goalId,criteria:{}}],...extra});
  fakeRun(project,'run-old',state('alpha','2026-01-01T00:00:00Z'));
  fakeRun(project,'run-new',state('beta','2026-03-01T00:00:00Z'));
  fakeRun(project,'run-newer-alpha',state('alpha','2026-02-01T00:00:00Z',{status:'no-action'}));
  fakeRun(project,'run-open',{status:'pending',startedAt:'2026-04-01T00:00:00Z',reviews:[{goalId:'gamma'}]});
  fakeRun(project,'run-broken','{');
  fakeRun(project,'run-old-format',{status:'blocked'});
  const ranking = await supervisedCommand(['next-goal',config]);
  assert.deepEqual(ranking.map(r=>r.goal),['gamma','alpha','beta']);
  assert.equal(ranking[0].lastReviewedAt,null);
  assert.equal(ranking[1].lastStatus,'no-action');
  assert.equal(ranking[1].lastReviewedAt,'2026-02-01T00:00:00Z');
  assert.match(ranking[0].reason,/Never reviewed/);
  const cli_ = JSON.parse(execFileSync(process.execPath,[cli,'loop','next-goal',config]));
  assert.deepEqual(cli_,ranking);
  assert.equal((await startSupervised(config)).goal.id,'gamma');
  assert.equal((await startSupervised(config,{goal:'beta'})).goal.id,'beta');
  const spec = JSON.parse(readFileSync(config));
  writeFileSync(config,JSON.stringify({...spec,goal:'beta'}));
  const fixedRanking = await supervisedCommand(['next-goal',config]);
  assert.deepEqual([fixedRanking[0].goal,fixedRanking[0].reason],['beta','Profile goal']);
  assert.equal((await startSupervised(config)).goal.id,'beta');
});

test('review and plan handoffs carry the open items of the last finished run for the goal, bounded',async t=>{
  const {config,project} = twoGoals(t);
  const long = 'x'.repeat(500);
  fakeRun(project,'run-a',{status:'blocked',reason:'Repair limit reached',startedAt:'2026-01-01T00:00:00Z',
    reviews:[{goalId:'alpha',criteria:{c1:{unverified:'Is the panel fresh?'},c2:{demonstrated:'ok'},c3:{unverified:long}}},{goalId:'beta',criteria:{}}],
    plan:{plan:[{action:'Refresh panel',goals:['alpha']},{action:'Other goal work',goals:['beta']}],goalProposals:[]},acceptance:{unverified:['Not run in production']}});
  for (let i = 0; i < 20; i++) fakeRun(project,'run-n'+i,{status:'blocked',reason:'older '+i,startedAt:'2025-01-01T00:00:00Z',reviews:[{goalId:'alpha',criteria:{}}]});
  const first = await startSupervised(config,{goal:'alpha'});
  assert.equal(first.history.lastStatus,'blocked');
  assert.equal(first.history.lastReviewedAt,'2026-01-01T00:00:00Z');
  assert.equal(first.history.lastRun,join(realpathSync(project),'.mnmx/supervised/run-a'));
  assert.deepEqual(first.history.open.map(x=>x.slice(0,12)),['Is the panel','xxxxxxxxxxxx','Not run in p','Repair limit','Refresh pane']);
  assert.ok(first.history.open[1].length <= 300);
  assert.match(first.instruction,/history\.open still holds/);
  assert.equal(first.queue,undefined);
  const second = await respond(first,{...finding,gap:null,nextStep:null});
  assert.equal(second.history.lastStatus,'blocked');
  assert.match(second.instruction,/Prefer finishing an item in history\.open/);
  const fresh = await startSupervised(config,{goal:'gamma'});
  assert.equal(fresh.history,undefined);
  assert.doesNotMatch(fresh.instruction,/history\.open/);
});

test('evidence commands run in the live project, register as citable artifacts and never enter the candidate',async t=>{
  const evidence = [{id:'panel',command:['{node}','-e',"console.log('score '+require('fs').readFileSync('live.sqlite','utf8'))"]},
    {id:'bad',command:['{node}','-e',"console.log('partial');process.exit(3)"]},{id:'big',command:['{node}','-e',"console.log('y'.repeat(100))"],maxBytes:10}];
  const {config,project} = fixture(t,{evidence});
  const first = await startSupervised(config);
  assert.deepEqual(first.missingEvidence.map(m=>m.id),['bad'],JSON.stringify(first.missingEvidence));
  const panel = first.artifacts.find(a=>a.id === 'evidence:panel');
  assert.equal(readFileSync(panel.path,'utf8'),'score private\n');
  assert.equal(panel.sha256,hash(readFileSync(panel.path)));
  assert.equal(readFileSync(join(first.workspace,'.evidence/panel.txt'),'utf8'),'score private\n');
  assert.equal(readFileSync(join(first.workspace,'.evidence/big.txt'),'utf8'),'yyyyyyyyyy');
  const header = JSON.parse(readFileSync(join(first.run,'evidence/panel.json')));
  assert.deepEqual([header.exitCode,header.bytes],[0,14]);
  assert.ok(Number.isFinite(Date.parse(first.captures['evidence:panel'].fetchedAt)));
  assert.equal(JSON.parse(readFileSync(join(first.run,'evidence/big.json'))).truncated,true);
  assert.equal(JSON.parse(readFileSync(join(first.run,'evidence/bad.json'))).exitCode,3);
  assert.equal(first.artifacts.some(a=>a.id === 'evidence:bad'),false);
  assert.match(first.missingEvidence[0].reason,/Process failed: 3/);
  const next = await respond(first,{...finding,evidence:[{artifactId:'evidence:panel',observation:'Score is recorded'}]});
  assert.equal(next.stage,'plan');
  assert.deepEqual(next.missingEvidence.map(m=>m.id),['bad']);
  const impl = await respond(next,plan);
  const edit = join(impl.workspace,'src/app.mjs');
  assert.equal(existsSync(join(impl.workspace,'.evidence')),false);
  writeFileSync(edit,"import {readFileSync} from 'node:fs';console.log(JSON.stringify({gaps:JSON.parse(readFileSync(process.argv[2])).missing.length}))");
  const result = await respond(impl,done);
  assert.equal(result.status,'implemented');
  assert.doesNotMatch(readFileSync(result.report.implemented.patch,'utf8'),/evidence/);
  // Early edits to the inspection copy do not carry the evidence files.
  const again = await startSupervised(config);
  chmodSync(join(again.workspace,'src/app.mjs'),0o644);
  writeFileSync(join(again.workspace,'src/app.mjs'),'changed');
  await assert.rejects(respond(again,finding),/Inspection edits retained/);
  const restored = await supervisedAction(again.run);
  assert.doesNotMatch(readFileSync(JSON.parse(readFileSync(join(again.run,'state.json'))).earlyEdits,'utf8'),/\.evidence/);
  assert.equal(readFileSync(join(restored.workspace,'.evidence/panel.txt'),'utf8'),'score private\n');
  const doctor = JSON.parse(execFileSync(process.execPath,[cli,'loop','doctor',config,'--check']));
  assert.deepEqual(Object.fromEntries(Object.entries(doctor.evidence).map(([id,e])=>[id,e.ok])),{panel:true,bad:false,big:true});
  writeFileSync(config,JSON.stringify({...JSON.parse(readFileSync(config)),evidence:[evidence[0],evidence[0]]}));
  await assert.rejects(startSupervised(config),/unique/);
});

test('a supervised start lists the eligible queue items without claiming them',async t=>{
  const root = mkdtempSync(join(tmpdir(),'mnmx-supervised-queue-'));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  const git = (...a)=>execFileSync('git',['-C',root,...a],{encoding:'utf8'});
  git('init','-q');
  writeFileSync(join(root,'README.md'),'Promise');
  git('add','README.md');
  git('-c','user.name=t','-c','user.email=t@example.invalid','commit','-qm','base');
  execFileSync(process.execPath,[fileURLToPath(new URL('cli.js',import.meta.resolve('@mnmx/engine'))),'init'],{cwd:root});
  const loop = join(root,'mnmx/loop.json');
  const queued = JSON.parse(readFileSync(loop));
  const goals = JSON.parse(readFileSync(join(root,'mnmx/goals.json')));
  writeFileSync(loop,JSON.stringify({...queued,items:[{id:'first-item',goal:goals[0].id,expects:'Write the example'}]}));
  const first = await startSupervised(loop,{project:root});
  assert.deepEqual(first.queue,[{id:'first-item',goal:goals[0].id,expects:'Write the example'}]);
});

test('supervised review isolates unverified criteria and replays the submitted text', async t => {
  const {config,project} = fixture(t);
  const goals = JSON.parse(readFileSync(join(project,'goals.json')));
  goals[0].acceptance = {first:'First', second:'Second', third:'Third'};
  writeFileSync(join(project,'goals.json'),JSON.stringify(goals));
  writeFileSync(join(project,'src/app.mjs'), '/* unique\ntext, same\ntext, same\ttext */\nconsole.log(JSON.stringify({gaps:1}))');
  const first = await startSupervised(config);
  const entry = quote => ({demonstrated:'Observed',unverified:null,build:'v1',evidence:[{path:'src/app.mjs',quote}]});
  const answer = {...finding,criteria:{first:entry('unique text'),second:entry('same text'),third:entry('gaps:1')}};
  const next = await respond(first,answer);
  assert.equal((await respond(first,answer)).token,next.token);
  const review = JSON.parse(readFileSync(join(first.run,'state.json'))).reviews[0];
  assert.equal(review.criteria.first.evidence[0].quote,'unique\ntext');
  assert.equal(review.criteria.second.demonstrated,null);
  assert.equal(review.criteria.second.build,null);
  assert.equal(review.evidenceFollowUps[0].citation.quote,'same text');
  assert.deepEqual(review.criteria.third,answer.criteria.third);
  assert.equal(answer.criteria.first.evidence[0].quote,'unique text');
});

test('recheck keeps a rejected acceptance review blocked, and doctor does not advise it',async t=>{
  const {config,project} = fixture(t,{acceptanceReview:true,maxRepairs:0});
  const {review} = await toAcceptance(config);
  const blocked = await respond(review,complaint);
  assert.equal(blocked.status,'blocked');
  const doctor = await supervisedCommand(['doctor','--run',blocked.run]);
  assert.notEqual(doctor.args?.[0],'recheck');
  assert.match(JSON.stringify(doctor),/The output lost its label/);
  const rechecked = await recheckSupervised(blocked.run);
  assert.equal(rechecked.status,'blocked');
  assert.match(rechecked.reason,/repeats only the checks, not the review/);
  assert.ok(rechecked.report.unresolved.includes('The output lost its label'));
  assert.equal(rechecked.report.implemented,null);
  assert.equal(rechecked.report.apply,undefined);
  await assert.rejects(supervisedCommand(['apply',blocked.run]),/Expected a finished run/);
  assert.match(readFileSync(join(project,'src/app.mjs'),'utf8'),/gaps:1/);
});

test('a run that hit its session limit before the review becomes implemented on recheck and says no review ran',async t=>{
  const {config} = fixture(t,{acceptanceReview:true,limits:{sessions:3}});
  const stopped = await build(config,fixedApp);
  assert.equal(stopped.status,'blocked');
  assert.equal(state(stopped.run).acceptance,undefined);
  const doctor = await supervisedCommand(['doctor','--run',stopped.run]);
  assert.equal(doctor.args?.[0],'recheck');
  const rechecked = await recheckSupervised(stopped.run);
  assert.equal(rechecked.status,'implemented');
  assert.equal(rechecked.report.acceptance.ran,false);
  assert.ok(rechecked.report.unresolved.includes('No review of the candidate against the goal was run.'));
});

test('a profile without the acceptance review rechecks to implemented as before',async t=>{
  const {config} = fixture(t);
  const result = await build(config,fixedApp);
  const rechecked = await recheckSupervised(result.run);
  assert.equal(rechecked.status,'implemented');
  assert.equal(rechecked.report.acceptance.reason,'The profile sets acceptanceReview to false.');
});

// Strict structured output refuses a schema with an optional property, so list every property missing from required.
const optional = (schema,at = 'schema') => [
  ...(schema.anyOf ?? []).flatMap((branch,i) => optional(branch,at+'|'+i)),
  ...Object.entries(schema.properties ?? {}).flatMap(([key,field]) => [
    ...(schema.required?.includes(key) ? [] : [at+'.'+key]), ...optional(field,at+'.'+key)]),
  ...(schema.items ? optional(schema.items,at+'[]') : [])];
const walk = response => assert.deepEqual(optional(response.responseSchema),[],response.stage);

test('the handed-out goal decision schema has every property required',async t => {
  const {config,project} = fixture(t,{goal:'goals.maintain',replayCases:[],candidate:{include:['src','goals.json','retained.json']}});
  const defs = JSON.parse(readFileSync(join(project,'goals.json')));
  defs.push({...defs[0],id:'goals.maintain',statement:'Keep goals current'});
  writeFileSync(join(project,'goals.json'),JSON.stringify(defs));
  const next = await respond(await startSupervised(config),finding);
  const decision = await respond(next,{summary:'Revise',plan:[],goalProposals:[{...plan.plan[0],goals:['goals.maintain']}],acquire:null});
  assert.equal(decision.stage,'goal-decision');
  walk(decision);
  assert.deepEqual(optional({type:'object',properties:{a:{type:'string'}},required:[]}),['schema.a'],'the walk finds an optional property');
});

test('every property of every handed-out stage schema is required, and a plan answer may leave its check out',async t => {
  const goals = JSON.parse(readFileSync(join(fixture(t).project,'goals.json')));
  const {config,project} = fixture(t,{acceptanceReview:true,maxRepairs:1,claimPlans:true});
  writeFileSync(join(project,'goals.json'),JSON.stringify([{...goals[0],acceptance:{works:'It works'}}]));
  const first = await startSupervised(config);
  walk(first);
  const criteria = {works:{demonstrated:null,unverified:'Unchecked',build:null,evidence:[]}};
  const planning = await respond(first,{...finding,criteria,assessments:[]});
  walk(planning);
  const withoutCheck = await respond(planning,plan);
  walk(withoutCheck);
  assert.equal(withoutCheck.stage,'implementation');
  writeFileSync(join(withoutCheck.workspace,'src/app.mjs'),fixedApp);
  const reviewing = await respond(withoutCheck,done);
  walk(reviewing);
  const repairing = await respond(reviewing,complaint);
  walk(repairing);
  const answer = {...plan,plan:[{...plan.plan[0],check:{command:['{node}','-e','0']}}]};
  assert.equal((await respond(await respond(await startSupervised(config),{...finding,criteria,assessments:[]}),answer)).stage,'implementation');
  const nulled = {...plan,plan:[{...plan.plan[0],check:null}]};
  assert.equal((await respond(await respond(await startSupervised(config),{...finding,criteria,assessments:[]}),nulled)).stage,'implementation');
});

// Recheck repeats the checks and the plan's check, and never clears a review rejection.
const nodeCheck = body => ['{node}','-e',body];
const wantsFixed = nodeCheck("process.exit(require('fs').readFileSync('src/app.mjs','utf8').includes('gaps:4') ? 0 : 1)");
const planWith = check => ({...plan,plan:[{...plan.plan[0],check:{command:check}}]});
const needsValue = nodeCheck("process.exit(process.env.NEED_VALUE === '1' ? 0 : 1)");

test('recheck keeps a run blocked when its saved plan check failed on the candidate',async t=>{
  const {config} = fixture(t,{maxRepairs:0});
  const blocked = await build2(config,planWith(nodeCheck('process.exit(1)')));
  assert.equal(blocked.status,'blocked');
  assert.equal(blocked.reason,'A plan check failed on the candidate; repair limit reached');
  const rechecked = await recheckSupervised(blocked.run);
  assert.equal(rechecked.status,'blocked');
  assert.equal(state(blocked.run).planChecks[0].status,'failed');
  assert.ok(rechecked.report.unresolved.some(u => u.includes('process.exit(1)')));
  assert.equal(rechecked.report.apply,undefined);
  await assert.rejects(supervisedCommand(['apply',blocked.run]),/Expected a finished run/);
});

test('recheck runs a plan check that never ran because the main check needed an environment value',async t=>{
  const settings = {maxRepairs:0,replayCases:[],loopCheck:needsValue};
  const passing = fixture(t,settings);
  const first = await build2(passing.config,planWith(wantsFixed));
  assert.equal(first.status,'blocked');
  assert.deepEqual(state(first.run).planChecks,[]);
  const rechecked = await recheckSupervised(first.run,{NEED_VALUE:'1'});
  assert.equal(rechecked.status,'implemented');
  assert.equal(rechecked.report.receipt.planChecks[0].status,'confirmed');

  const failing = fixture(t,settings);
  const second = await build2(failing.config,planWith(nodeCheck('process.exit(1)')));
  assert.equal(second.status,'blocked');
  const blocked = await recheckSupervised(second.run,{NEED_VALUE:'1'});
  assert.equal(blocked.status,'blocked');
  assert.equal(state(second.run).planChecks[0].status,'failed');
  assert.ok(blocked.report.unresolved.some(u => u.includes('process.exit(1)')));
  await assert.rejects(supervisedCommand(['apply',second.run]),/Expected a finished run/);
});

test('the same rejected files sent again stay blocked on recheck, while the review is open and at the session limit',async t=>{
  const open = fixture(t,{acceptanceReview:true,maxRepairs:1});
  const {review} = await toAcceptance(open.config);
  const repair = await respond(review,complaint);
  const again = await respond(repair,done);
  assert.equal(again.stage,'acceptance');
  assert.equal(state(again.run).acceptance.accepted,false);
  await assert.rejects(recheckSupervised(again.run),/open acceptance stage/);
  const blocked = await respond(again,complaint);
  assert.equal(blocked.status,'blocked');
  const rechecked = await recheckSupervised(blocked.run);
  assert.equal(rechecked.status,'blocked');
  assert.ok(rechecked.report.unresolved.includes('The output lost its label'));
  assert.equal(rechecked.report.unresolved.includes('No review of the candidate against the goal was run.'),false);
  await assert.rejects(supervisedCommand(['apply',blocked.run]),/Expected a finished run/);

  const limited = fixture(t,{acceptanceReview:true,maxRepairs:1,limits:{sessions:5}});
  const second = await toAcceptance(limited.config);
  const stopped = await respond(await respond(second.review,complaint),done);
  assert.equal(stopped.status,'blocked');
  assert.match(stopped.reason,/Session limit/);
  const doctor = await supervisedCommand(['doctor','--run',stopped.run]);
  assert.notEqual(doctor.args?.[0],'recheck');
  const again2 = await recheckSupervised(stopped.run);
  assert.equal(again2.status,'blocked');
  assert.ok(again2.report.unresolved.includes('The output lost its label'));
  assert.equal(again2.report.unresolved.includes('No review of the candidate against the goal was run.'),false);
  await assert.rejects(supervisedCommand(['apply',stopped.run]),/Expected a finished run/);
});

test('a different candidate that recheck accepts lists the findings of the earlier rejected one',async t=>{
  const {config} = fixture(t,{acceptanceReview:true,maxRepairs:1,limits:{sessions:5}});
  const {review} = await toAcceptance(config);
  const repair = await respond(review,complaint);
  writeFileSync(join(repair.workspace,'src/app.mjs'),"console.log(JSON.stringify({gaps:4,label:1}))");
  const stopped = await respond(repair,done);
  assert.equal(stopped.status,'blocked');
  const rechecked = await recheckSupervised(stopped.run);
  assert.equal(rechecked.status,'implemented');
  assert.equal(rechecked.report.acceptance.ran,false);
  assert.ok(rechecked.report.unresolved.includes('Found in an earlier candidate and not reviewed since: The output lost its label'));
});

test('recheck is refused while a review or a repair is open, and the open stage still takes its answer',async t=>{
  const {config} = fixture(t,{acceptanceReview:true,maxRepairs:1});
  const {review} = await toAcceptance(config);
  const before = readFileSync(join(review.run,'state.json'),'utf8');
  await assert.rejects(recheckSupervised(review.run),/open acceptance stage.*Answer the open stage or continue the run/);
  assert.equal(readFileSync(join(review.run,'state.json'),'utf8'),before);
  const repair = await respond(review,complaint);
  const during = readFileSync(join(repair.run,'state.json'),'utf8');
  await assert.rejects(recheckSupervised(repair.run),/open repair stage/);
  assert.equal(readFileSync(join(repair.run,'state.json'),'utf8'),during);
  writeFileSync(join(repair.workspace,'src/app.mjs'),"console.log(JSON.stringify({gaps:4,label:1}))");
  const again = await respond(repair,done);
  assert.equal(again.stage,'acceptance');
  assert.equal((await respond(again,accepted)).status,'implemented');
});

test('an accepted run with a passing plan check stays implemented after two rechecks',async t=>{
  const {config} = fixture(t,{acceptanceReview:true});
  const {review} = await toAcceptance(config,fixedApp,planWith(wantsFixed));
  const result = await respond(review,accepted);
  assert.equal(result.status,'implemented');
  for (let i = 0; i < 2; i++) {
    const rechecked = await recheckSupervised(result.run);
    assert.equal(rechecked.status,'implemented');
    assert.equal(rechecked.report.receipt.planChecks[0].status,'confirmed');
    assert.equal(rechecked.report.acceptance.accepted,true);
  }
});

test('a plan check that the time limit stops reports the limit and is not recorded as failed',async t=>{
  const {config} = fixture(t,{maxRepairs:0,limits:{clock:'first-answer',elapsedMs:8000}});
  const blocked = await build2(config,planWith(nodeCheck('setTimeout(()=>{},30000)')));
  assert.equal(blocked.status,'blocked');
  assert.equal(blocked.reason,'Elapsed time limit reached');
  const [row] = state(blocked.run).planChecks;
  assert.notEqual(row.status,'failed');
  assert.equal(row.status,'cut-off');
  assert.deepEqual(state(blocked.run).planBaselines ?? {},{});
});

test('a plan check that fails near the time limit stays failed when its own output mentions a timeout',async t=>{
  const {config} = fixture(t,{maxRepairs:0,limits:{clock:'first-answer',elapsedMs:20000}});
  const blocked = await build2(config,planWith(nodeCheck("console.error('request timeout');process.exit(1)")));
  assert.equal(blocked.reason,'A plan check failed on the candidate; repair limit reached');
  assert.equal(state(blocked.run).planChecks[0].status,'failed');
});

test('the template prints the fields of a plan check that may be null',async t=>{
  const {config} = fixture(t);
  const next = await respond(await startSupervised(config),finding);
  const hints = [];
  t.mock.method(console,'error',text=>hints.push(text));
  await supervisedCommand(['template',next.run]);
  const text = hints.join('\n');
  for (const name of ['plan.check','plan.check.command','plan.check.expectBefore','goalProposals.check','goalProposals.check.command','goalProposals.check.expectBefore']) {
    assert.match(text,new RegExp('^'+name.replaceAll('.','\\.')+': ','m'));
  }
  assert.doesNotMatch(text,/^plan\.check: one of several forms/m);
});

test('a plan answer that is only null gives the ordinary invalid response message and the stage stays open',async t=>{
  const {config} = fixture(t);
  const next = await respond(await startSupervised(config),finding);
  await assert.rejects(supervisedAction(next.run,null),error => error.constructor !== TypeError && /Invalid/.test(error.message));
  assert.equal(state(next.run).status,'pending');
  assert.equal((await respond(next,plan)).stage,'implementation');
});

test('a plan check may use only the node, workspace and scratch placeholders',async t=>{
  const {config} = fixture(t);
  const next = await respond(await startSupervised(config),finding);
  await assert.rejects(respond(next,planWith(['{node}','{other}'])),/may use only the placeholders/);
  assert.equal(state(next.run).status,'pending');
  assert.equal((await respond(next,planWith(['{node}','{workspace}','{scratch}']))).stage,'implementation');
});

test('a recheck with another scratch variable runs the unchanged project again',async t=>{
  const {config} = fixture(t,{maxRepairs:0,replayCases:[],loopCheck:needsValue});
  const first = await build2(config,planWith(nodeCheck("process.exit(process.env.EXTRA ? 0 : 1)")));
  assert.equal(first.status,'blocked');
  const rechecked = await recheckSupervised(first.run,{NEED_VALUE:'1'});
  const keys = Object.keys(state(first.run).planBaselines);
  await recheckSupervised(first.run,{},['EXTRA']);
  assert.equal(Object.keys(state(first.run).planBaselines).length,keys.length+1);
  assert.equal(rechecked.status,'blocked');
});

test('doctor names the linked retry after a failed plan check',async t=>{
  const {config} = fixture(t,{maxRepairs:0});
  const blocked = await build2(config,planWith(nodeCheck('process.exit(1)')));
  const doctor = await supervisedCommand(['doctor','--run',blocked.run]);
  const named = [doctor.args,...(doctor.alternatives ?? []).map(a => a.args)];
  assert.ok(named.some(a => a?.[0] === 'recheck'));
  assert.ok(named.some(a => a?.includes('--retry')));
});

test('a plan check refuses only reserved or lone unknown placeholders',async t=>{
  const {config} = fixture(t);
  const next = await respond(await startSupervised(config),finding);
  for (const bad of ['{foo}','a{baseline}b','{input}']) {
    await assert.rejects(respond(next,planWith(['{node}','-e',bad])),new RegExp('refused: '+bad.replace(/[{}]/g,'\\$&')));
  }
  assert.equal((await respond(next,planWith(['{node}','-e','"${F}" s{2}ing const {argv}=process']))).stage,'implementation');
});

test('a plan check that hangs only on the unchanged project is judged but not confirmed',async t=>{
  const hang = nodeCheck("if(require('fs').readFileSync('src/app.mjs','utf8').includes('gaps:4'))process.exit(0);setTimeout(()=>{},30000)");
  for (const expectBefore of ['fail','pass']) {
    const {config} = fixture(t,{maxRepairs:0,limits:{clock:'first-answer',elapsedMs:6000}});
    const body = {...plan,plan:[{...plan.plan[0],check:{command:hang,expectBefore}}]};
    const result = await build2(config,body);
    assert.equal(result.status,'implemented',expectBefore);
    const [row] = state(result.run).planChecks;
    assert.equal(row.status,'not-distinguishing',expectBefore);
    assert.equal(row.before.passed,false);
    assert.equal(row.before.stoppedByTimeLimit,true);
    assert.ok(result.report.unresolved.some(u => /was stopped by the time limit on the unchanged project, so it is not known whether it passes there/.test(u)),expectBefore);
  }
});

test('a plan check that the command limit stops on the unchanged project is not confirmed',async t=>{
  const slow = nodeCheck("if(require('fs').readFileSync('src/app.mjs','utf8').includes('gaps:4'))process.exit(0);setTimeout(()=>{},30000)");
  for (const expectBefore of ['fail','pass']) {
    const {config} = fixture(t,{maxRepairs:0,agentTimeoutMs:2000,limits:{clock:'first-answer',elapsedMs:60000}});
    const result = await build2(config,{...plan,plan:[{...plan.plan[0],check:{command:slow,expectBefore}}]});
    assert.equal(result.status,'implemented',expectBefore);
    const [row] = state(result.run).planChecks;
    assert.equal(row.status,'not-distinguishing',expectBefore);
    assert.equal(row.before.stoppedByTimeLimit,true);
    assert.equal(Object.keys(state(result.run).planBaselines).length,1,expectBefore);
    assert.ok(result.report.unresolved.some(u => /was stopped by the time limit on the unchanged project/.test(u)),expectBefore);
  }
});

test('a plan check with ordinary braces runs as written',async t=>{
  for (const command of [['/bin/sh','-c','F=src/app.mjs; grep -q "gaps:4" "${F}"'],['grep','-qE','gap{1}s:4','src/app.mjs'],nodeCheck("const {argv}=process;process.exit(argv.length && require('fs').readFileSync('src/app.mjs','utf8').includes('gaps:4') ? 0 : 1)")]) {
    const {config} = fixture(t);
    const result = await build2(config,planWith(command));
    assert.equal(result.status,'implemented');
    assert.equal(state(result.run).planChecks[0].status,'confirmed',command.join(' '));
  }
});

test('doctor offers a recheck first after a cut-off plan check and the linked retry as the alternative',async t=>{
  const {config} = fixture(t,{maxRepairs:0,limits:{clock:'first-answer',elapsedMs:8000}});
  const blocked = await build2(config,planWith(nodeCheck('setTimeout(()=>{},30000)')));
  const doctor = await supervisedCommand(['doctor','--run',blocked.run]);
  assert.deepEqual(doctor.args,['recheck',blocked.run]);
  assert.ok(doctor.alternatives.some(a => a.args.includes('--retry')));
  assert.doesNotMatch(doctor.action,/ends the same way/);
});

test('doctor keeps the linked retry first after a failed plan check and names --env in the recheck alternative',async t=>{
  const {config} = fixture(t,{maxRepairs:0});
  const blocked = await build2(config,planWith(nodeCheck('process.exit(1)')));
  const doctor = await supervisedCommand(['doctor','--run',blocked.run]);
  assert.ok(doctor.args.includes('--retry'));
  const [alternative] = doctor.alternatives;
  assert.deepEqual(alternative.args.slice(0,3),['recheck',blocked.run,'--env']);
  assert.match(alternative.args[3],/^<.+>$/);
});

test('a recheck whose main checks fail drops the old plan check and doctor does not blame it',async t=>{
  const {config} = fixture(t,{maxRepairs:0,replayCases:[],loopCheck:nodeCheck("process.exit(process.env.FAIL === '1' ? 1 : 0)")});
  const blocked = await build2(config,planWith(nodeCheck('process.exit(1)')));
  assert.equal(state(blocked.run).planChecks[0].status,'failed');
  const rechecked = await recheckSupervised(blocked.run,{FAIL:'1'});
  assert.equal(rechecked.status,'blocked');
  assert.deepEqual(state(blocked.run).planChecks,[]);
  assert.equal(rechecked.report.planChecks,undefined);
  assert.ok(!rechecked.report.unresolved.some(u => /plan check/.test(u)));
  const doctor = await supervisedCommand(['doctor','--run',blocked.run]);
  assert.doesNotMatch(doctor.action,/plan check/);
});

function trackedProfile(t) {
  const {config,project} = fixture(t);
  const spec = JSON.parse(readFileSync(config));
  delete spec.candidate;
  spec.replayCases = [];
  writeFileSync(join(project,'review.json'),JSON.stringify(spec));
  return {project,start:() => startSupervised(join(project,'review.json'),{project})};
}

function withEnv(t,values) {
  const saved = Object.fromEntries(Object.keys(values).map(k => [k,process.env[k]]));
  Object.assign(process.env,values);
  t.after(() => { for (const [k,v] of Object.entries(saved)) v === undefined ? delete process.env[k] : process.env[k] = v; });
}

test('a project whose tracked file list is longer than one megabyte is read',async t=>{
  const {project,start} = trackedProfile(t);
  execFileSync('git',['init','--quiet'],{cwd:project});
  mkdirSync(join(project,'long'));
  for (let i = 0; i < 6000; i++) writeFileSync(join(project,'long','n'.repeat(200)+i),'');
  execFileSync('git',['add','src','long'],{cwd:project});
  assert.ok(execFileSync('git',['ls-files','-z'],{cwd:project,encoding:'utf8',maxBuffer:1 << 30}).length > 1024 * 1024);
  const stage = await start();
  assert.ok(Object.keys(JSON.parse(readFileSync(stage.manifest)).files).length > 6000);
});

test('outside Git the profile is told to declare its files',async t=>{
  const {project,start} = trackedProfile(t);
  withEnv(t,{GIT_CEILING_DIRECTORIES:join(project,'..')});
  await assert.rejects(start(),/not in a Git repository.*candidate\.include/);
});

test('a Git failure other than a missing repository is passed on',async t=>{
  const {project,start} = trackedProfile(t);
  execFileSync('git',['init','--quiet'],{cwd:project});
  const bin = mkdtempSync(join(tmpdir(),'mnmx-git-stub-'));
  t.after(()=>rmSync(bin,{recursive:true,force:true}));
  writeFileSync(join(bin,'git'),'#!/bin/sh\necho "fatal: index file corrupt" >&2\nexit 128\n',{mode:0o755});
  withEnv(t,{PATH:bin+':'+process.env.PATH});
  await assert.rejects(start(),error => /index file corrupt/.test(error.message) && !/not in a Git repository.*candidate\.include/.test(error.message));
});

test('doctor gives only the linked retry when the profile has no check of its own to rerun',async t=>{
  for (const [check,status] of [[nodeCheck('setTimeout(()=>{},30000)'),'cut-off'],[nodeCheck('process.exit(1)'),'failed']]) {
    const {config} = fixture(t,{maxRepairs:0,limits:{clock:'first-answer',elapsedMs:8000}});
    const blocked = await build2(config,planWith(check));
    assert.equal(state(blocked.run).planChecks[0].status,status);
    const withChecks = await supervisedCommand(['doctor','--run',blocked.run]);
    assert.ok([withChecks.args,...withChecks.alternatives.map(a => a.args)].some(a => a[0] === 'recheck'),status);
    const file = join(blocked.run,'state.json');
    const saved = JSON.parse(readFileSync(file,'utf8'));
    saved.verification.results = [];
    writeFileSync(file,JSON.stringify(saved));
    const doctor = await supervisedCommand(['doctor','--run',blocked.run]);
    assert.ok(doctor.args.includes('--retry'),status);
    assert.equal([doctor.args,...(doctor.alternatives ?? []).map(a => a.args)].filter(a => a[0] === 'recheck').length,0,status);
    assert.match(doctor.action,/no check of its own/,status);
  }
});

test('doctor says a run whose checks passed stopped before the acceptance review',async t=>{
  const {config} = fixture(t,{acceptanceReview:true,limits:{sessions:3}});
  const stopped = await build(config,fixedApp);
  assert.equal(state(stopped.run).verification.passed,true);
  const doctor = await supervisedCommand(['doctor','--run',stopped.run]);
  assert.deepEqual(doctor.args,['recheck',stopped.run]);
  assert.match(doctor.action,/checks passed and the run stopped before the acceptance review/);
  assert.match(doctor.action,/recheck finishes it without a review/);
  assert.doesNotMatch(doctor.action,/Inspect the failed checks/);
});

// Doctor advises a recheck only when a recheck can finish the run.
const buildAs = async (config,change,body) => {
  const stage = await respond(await respond(await startSupervised(config),finding),plan);
  if (change !== null) writeFileSync(join(stage.workspace,'src/app.mjs'),change);
  return respond(stage,body);
};
const unchangedApp = "console.log(JSON.stringify({gaps:1}))";
const noRecheck = doctor => assert.equal([doctor.args,...(doctor.alternatives ?? []).map(a => a.args)].filter(a => a?.[0] === 'recheck').length,0);

for (const acceptanceReview of [true,false]) {
  test(`doctor gives the linked retry when the builder did not confirm the change ${acceptanceReview ? 'with' : 'without'} an acceptance review`,async t=>{
    const {config} = fixture(t,{acceptanceReview,maxRepairs:0});
    const blocked = await buildAs(config,fixedApp,{...done,verified:false});
    assert.equal(blocked.status,'blocked');
    assert.equal(state(blocked.run).verification.passed,true);
    const doctor = await supervisedCommand(['doctor','--run',blocked.run]);
    assert.ok(doctor.args.includes('--retry'));
    noRecheck(doctor);
    assert.match(doctor.action,/checks passed, but the builder did not confirm the change/);
    assert.doesNotMatch(doctor.action,/recheck finishes/);
    const rechecked = await recheckSupervised(blocked.run);
    assert.equal(rechecked.status,'verified');
  });

  test(`doctor gives the linked retry when the candidate changed nothing ${acceptanceReview ? 'with' : 'without'} an acceptance review`,async t=>{
    const {config} = fixture(t,{acceptanceReview,maxRepairs:0,replayCases:[],loopCheck:['{node}','-e','process.exit(0)']});
    const blocked = await buildAs(config,unchangedApp,done);
    assert.equal(blocked.status,'blocked');
    assert.equal(state(blocked.run).verification.passed,true);
    const doctor = await supervisedCommand(['doctor','--run',blocked.run]);
    assert.ok(doctor.args.includes('--retry'));
    noRecheck(doctor);
    assert.match(doctor.action,/checks passed, but the candidate changed nothing/);
  });
}

test('doctor gives the linked retry after the session limit came before a repair, and the retry is accepted',async t=>{
  const {config} = fixture(t,{acceptanceReview:true,maxRepairs:1,limits:{sessions:3}});
  const blocked = await buildAs(config,fixedApp,{...done,verified:false});
  assert.equal(blocked.status,'blocked');
  assert.match(blocked.reason,/Session limit reached before repair/);
  const doctor = await supervisedCommand(['doctor','--run',blocked.run]);
  noRecheck(doctor);
  assert.equal(doctor.args[0],'loop');
  assert.ok(doctor.args.includes('--retry'));
  const retried = await supervisedCommand(doctor.args.slice(1));
  assert.equal(retried.status,'pending');
  assert.equal(retried.report?.retryOf ?? state(retried.run).retryOf,blocked.run);
});

test('doctor keeps the recheck for a confirmed, changed run that only the time limit stopped, with or without a review',async t=>{
  const {config} = fixture(t,{acceptanceReview:false,limits:{clock:'first-answer',elapsedMs:60000}});
  const blocked = await buildAs(config,fixedApp,done);
  const file = join(blocked.run,'state.json');
  const saved = JSON.parse(readFileSync(file,'utf8'));
  Object.assign(saved,{status:'blocked',reason:'Elapsed time limit reached',stage:'implementation',deadline:Date.now()-1000});
  writeFileSync(file,JSON.stringify(saved));
  const doctor = await supervisedCommand(['doctor','--run',blocked.run]);
  assert.deepEqual(doctor.args,['recheck',blocked.run]);
  assert.doesNotMatch(doctor.action,/acceptance review/);
});

test('doctor offers the linked retry beside the recheck when the project check itself failed',async t=>{
  const {config} = fixture(t,{maxRepairs:0});
  const blocked = await buildAs(config,'console.log(JSON.stringify({gaps:2}))',done);
  assert.equal(state(blocked.run).verification.passed,false);
  const doctor = await supervisedCommand(['doctor','--run',blocked.run]);
  assert.deepEqual(doctor.args,['recheck',blocked.run]);
  assert.ok(doctor.alternatives.some(a => a.args.includes('--retry')));
});

// An interrupted plan check is no result: SIGINT or SIGTERM reaches the harness while the check runs.
const interruptWhen = (condition,signal) => nodeCheck(`const t=require('fs').readFileSync('src/app.mjs','utf8').includes('gaps:4');if(${condition}){process.kill(process.ppid,'${signal}');setTimeout(()=>{},30000)}else process.exit(t?0:1)`);

test('a plan check interrupted on the unchanged project is not kept, never confirmed, and blocks the run',async t=>{
  const {config} = fixture(t,{maxRepairs:0});
  const result = await build2(config,planWith(interruptWhen('!t','SIGINT')));
  assert.equal(result.status,'blocked');
  assert.match(result.reason,/interrupted/);
  const [check] = state(result.run).planChecks;
  assert.equal(check.before.interrupted,true);
  assert.notEqual(check.status,'confirmed');
  assert.equal(check.status,'cut-off');
  assert.deepEqual(Object.keys(state(result.run).planBaselines ?? {}),[]);
});

test('a plan check interrupted on the candidate is cut off, not failed, and doctor names the interruption',async t=>{
  const {config} = fixture(t,{maxRepairs:0});
  const blocked = await build2(config,planWith(interruptWhen('t','SIGTERM')));
  assert.equal(blocked.status,'blocked');
  assert.equal(state(blocked.run).planChecks[0].status,'cut-off');
  assert.match(blocked.reason,/interrupted/);
  const doctor = await supervisedCommand(['doctor','--run',blocked.run]);
  assert.match(doctor.action,/interrupted/);
  assert.deepEqual(doctor.args,['recheck',blocked.run]);
  const rechecked = await recheckSupervised(blocked.run);
  assert.equal(rechecked.status,'blocked');
  assert.equal(state(blocked.run).planChecks[0].status,'cut-off');
  assert.match(rechecked.reason,/interrupted/);
});

test('a plan check that hits the output limit is still a failure',async t=>{
  const {config} = fixture(t,{maxRepairs:0});
  const flood = nodeCheck("for(let n=0;n<20;n++)process.stdout.write('x'.repeat(1<<20));setTimeout(()=>{},30000)");
  const blocked = await build2(config,planWith(flood));
  assert.equal(state(blocked.run).planChecks[0].status,'failed');
});

test('doctor gives the linked retry after an interrupted plan check when the builder did not confirm, and the retry is accepted',async t=>{
  const {config} = fixture(t,{maxRepairs:0});
  const stage = await respond(await respond(await startSupervised(config),finding),planWith(interruptWhen('t','SIGTERM')));
  writeFileSync(join(stage.workspace,'src/app.mjs'),fixedApp);
  const blocked = await respond(stage,{...done,verified:false});
  assert.equal(blocked.status,'blocked');
  assert.equal(state(blocked.run).planChecks[0].status,'cut-off');
  const doctor = await supervisedCommand(['doctor','--run',blocked.run]);
  assert.ok(doctor.args.includes('--retry'));
  noRecheck(doctor);
  assert.match(doctor.action,/interrupted/);
  const retried = await supervisedCommand(doctor.args.slice(1));
  assert.equal(retried.status,'pending');
});

test('doctor offers no recheck after a failed plan check when the builder did not confirm',async t=>{
  const {config} = fixture(t,{maxRepairs:0});
  const stage = await respond(await respond(await startSupervised(config),finding),planWith(nodeCheck('process.exit(1)')));
  writeFileSync(join(stage.workspace,'src/app.mjs'),fixedApp);
  const blocked = await respond(stage,{...done,verified:false});
  assert.equal(state(blocked.run).planChecks[0].status,'failed');
  const doctor = await supervisedCommand(['doctor','--run',blocked.run]);
  assert.ok(doctor.args.includes('--retry'));
  noRecheck(doctor);
});

test('doctor keeps the recheck for a change of mode only that the session limit stopped',async t=>{
  const {config,project} = fixture(t,{acceptanceReview:true,maxRepairs:0,limits:{sessions:3},replayCases:[],loopCheck:['{node}','-e','process.exit(0)']});
  const app = join(project,'src/app.mjs');
  chmodSync(app,0o644);
  const stage = await respond(await respond(await startSupervised(config),finding),plan);
  chmodSync(join(stage.workspace,'src/app.mjs'),0o755);
  const stopped = await respond(stage,done);
  assert.equal(state(stopped.run).verification.passed,true);
  const doctor = await supervisedCommand(['doctor','--run',stopped.run]);
  assert.deepEqual(doctor.args,['recheck',stopped.run]);
  assert.doesNotMatch(doctor.action,/changed nothing/);
  const rechecked = await recheckSupervised(stopped.run);
  assert.equal(rechecked.status,'implemented');
  if (process.platform === 'win32') return;
  const apply = () => supervisedCommand(['apply',stopped.run]);
  chmodSync(app,0o600);
  assert.deepEqual((await apply()).differing,['src/app.mjs']);
  chmodSync(app,0o644);
  const result = await apply();
  assert.deepEqual(result.applied.modified,['src/app.mjs']);
  assert.equal(statSync(app).mode & 0o777,0o755);
  const repeated = await apply();
  assert.equal(repeated.alreadyApplied,true);
  assert.deepEqual(repeated.landed,result.landed);
});

test('a check whose own error output has a line about an interruption is a failure, not an interruption',async t=>{
  const {config} = fixture(t,{maxRepairs:0});
  const blocked = await build2(config,planWith(nodeCheck("console.error('Process failed: interrupted; fake');process.exit(1)")));
  const [check] = state(blocked.run).planChecks;
  assert.equal(check.status,'failed');
  assert.notEqual(check.after?.interrupted,true);
});

// The check on the unchanged project is saved only when it gave a real result.
const baselineStopped = (marker,onBaseline) => nodeCheck(`const fs=require('fs');if(fs.readFileSync('src/app.mjs','utf8').includes('gaps:1')){${onBaseline}}else process.exit(fs.existsSync(${JSON.stringify(marker)})?0:1)`);
const stoppedMarker = t => {
  const dir = mkdtempSync(join(tmpdir(),'mnmx-marker-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  return join(dir,'ready');
};

for (const [name,onBaseline,limits] of [
  ['interrupted',"process.kill(process.ppid,'SIGINT');setTimeout(()=>{},60000)",{}],
  ['stopped by the time limit of the run',"setTimeout(()=>{},60000)",{limits:{clock:'first-answer',elapsedMs:15000}}],
]) {
  test(`a check on the unchanged project that was ${name} is not saved, and doctor's advice finishes the run`,async t=>{
    const marker = stoppedMarker(t);
    const {config} = fixture(t,{maxRepairs:0,replayCases:[],loopCheck:baselineStopped(marker,onBaseline),...limits});
    const blocked = await buildAs(config,fixedApp,done);
    assert.equal(blocked.status,'blocked');
    assert.equal(state(blocked.run).baselineCheck,undefined);
    const doctor = await supervisedCommand(['doctor','--run',blocked.run]);
    assert.doesNotMatch(doctor.action,/also fails on the unchanged project/);
    assert.deepEqual(doctor.args,['recheck',blocked.run]);
    assert.ok(doctor.alternatives.some(a => a.args.includes('--retry')));
    writeFileSync(marker,'');
    assert.equal((await recheckSupervised(...doctor.args.slice(1))).status,'implemented');
  });
}

test('doctor does not blame the profile for a v0.2.0 run whose saved reason says exit interrupted',async t=>{
  const {config} = fixture(t,{maxRepairs:0,replayCases:[],loopCheck:nodeCheck('process.exit(1)')});
  const blocked = await buildAs(config,fixedApp,done);
  assert.match(state(blocked.run).baselineCheck.reason,/\(exit 1\)/);
  assert.match((await supervisedCommand(['doctor','--run',blocked.run])).action,/also fails on the unchanged project/);
  for (const exit of ['interrupted','aborted']) {
    const saved = state(blocked.run);
    saved.baselineCheck.reason = saved.baselineCheck.reason.replace(/\(exit [^)]*\)/,`(exit ${exit})`);
    writeFileSync(join(blocked.run,'state.json'),JSON.stringify(saved));
    const doctor = await supervisedCommand(['doctor','--run',blocked.run]);
    assert.doesNotMatch(doctor.action,/also fails on the unchanged project/);
    assert.deepEqual(doctor.args,['recheck',blocked.run]);
  }
});

test('a recheck with other settings drops the saved result for the unchanged project',async t=>{
  const {config} = fixture(t,{maxRepairs:0,replayCases:[],loopCheck:nodeCheck('process.exit(1)')});
  const blocked = await buildAs(config,fixedApp,done);
  assert.equal(state(blocked.run).baselineCheck.passed,false);
  await recheckSupervised(blocked.run,{OTHER:'1'});
  assert.equal(state(blocked.run).baselineCheck,undefined);
  const doctor = await supervisedCommand(['doctor','--run',blocked.run]);
  assert.doesNotMatch(doctor.action,/also fails on the unchanged project/);
});

test('doctor compares the file lists when candidate.patch is missing',async t=>{
  const {config} = fixture(t,{maxRepairs:0,replayCases:[],loopCheck:['{node}','-e','process.exit(0)']});
  const blocked = await buildAs(config,unchangedApp,done);
  rmSync(join(blocked.run,'candidate.patch'));
  const doctor = await supervisedCommand(['doctor','--run',blocked.run]);
  assert.match(doctor.action,/checks passed, but the candidate changed nothing/);
  noRecheck(doctor);
});

for (const [name,onBaseline,limits] of [
  ['interrupted',"process.kill(process.ppid,'SIGINT');setTimeout(()=>{},60000)",{}],
  ['stopped by the time limit of a run',"setTimeout(()=>{},60000)",{limits:{elapsedMs:3000}}],
]) {
  test(`doctor does not report a project check as ready when it was ${name}`,async t=>{
    const {config} = fixture(t,{replayCases:[],loopCheck:nodeCheck(onBaseline),...limits});
    const doctor = await supervisedCommand(['doctor',config,'--check']);
    assert.equal(doctor.checks.verification,false);
    assert.equal(doctor.ok,false);
    assert.match(doctor.verificationReason,/before it gave a result/);
    assert.doesNotMatch(doctor.verificationReason,/fails on the unchanged project/);
  });
}

// An interrupted check says nothing about the candidate. The run stops with the candidate kept, and a recheck can finish it.
const stoppedRun = async (t,{loopCheck,planCheck,change=fixedApp}) => {
  const marker = stoppedMarker(t);
  const {config} = fixture(t,{maxRepairs:2,acceptanceReview:Boolean(planCheck),...!planCheck && {replayCases:[],loopCheck:loopCheck(marker)}});
  const blocked = planCheck ? await build2(config,planWith(planCheck(marker))) : await buildAs(config,change,done);
  const saved = state(blocked.run);
  assert.equal(blocked.status,'blocked');
  assert.equal(saved.repairs,0);
  assert.equal(saved.sessions,3);
  assert.ok(saved.candidateDigest);
  assert.equal(saved.acceptance,undefined);
  const doctor = await supervisedCommand(['doctor','--run',blocked.run]);
  assert.deepEqual(doctor.args,['recheck',blocked.run]);
  assert.ok(doctor.alternatives.some(a => a.args.includes('--retry')));
  writeFileSync(marker,'');
  const rechecked = await recheckSupervised(blocked.run);
  assert.equal(rechecked.status,'implemented');
  assert.equal(state(blocked.run).candidateDigest,saved.candidateDigest);
  assert.equal(state(blocked.run).repairs,0);
  return {blocked,saved,doctor};
};
test('an interrupted check on the unchanged project blocks the run without a repair',async t=>{
  const {blocked} = await stoppedRun(t,{loopCheck:marker => nodeCheck(`const fs=require('fs');const app=fs.readFileSync('src/app.mjs','utf8');if(app.includes('gaps:1')){process.kill(process.ppid,'SIGINT');setTimeout(()=>{},60000)}else process.exit(fs.existsSync(${JSON.stringify(marker)})?0:1)`)});
  assert.equal(blocked.reason,'The check on the unchanged project was interrupted.');
  assert.equal(state(blocked.run).baselineCheck,undefined);
});

test('an interrupted check on the candidate blocks the run without a repair or a check on the unchanged project',async t=>{
  const log = join(mkdtempSync(join(tmpdir(),'mnmx-log-')),'runs');
  t.after(()=>rmSync(join(log,'..'),{recursive:true,force:true}));
  const {blocked} = await stoppedRun(t,{loopCheck:marker => nodeCheck(`const fs=require('fs');const app=fs.readFileSync('src/app.mjs','utf8');fs.appendFileSync(${JSON.stringify(log)},app.includes('gaps:4')?'candidate\\n':'unchanged\\n');if(!fs.existsSync(${JSON.stringify(marker)})&&app.includes('gaps:4')){process.kill(process.ppid,'SIGINT');setTimeout(()=>{},60000)}else process.exit(fs.existsSync(${JSON.stringify(marker)})?0:1)`)});
  assert.match(blocked.reason,/check on the candidate was interrupted/);
  assert.equal(readFileSync(log,'utf8').split('\n').filter(l => l === 'unchanged').length,0);
});

test('a plan check interrupted on the unchanged project blocks the run before any acceptance review',async t=>{
  const {blocked,saved} = await stoppedRun(t,{planCheck:marker => nodeCheck(`const fs=require('fs');if(fs.readFileSync('src/app.mjs','utf8').includes('gaps:4'))process.exit(0);if(!fs.existsSync(${JSON.stringify(marker)})){process.kill(process.ppid,'SIGINT');setTimeout(()=>{},60000)}else process.exit(1)`)});
  assert.match(blocked.reason,/plan check was interrupted/);
  assert.equal(saved.planChecks[0].after,undefined,'the check does not start on the candidate');
});

test('doctor drops the alternatives while another process owns the run',async t=>{
  const {config} = fixture(t,{maxRepairs:0});
  const blocked = await buildAs(config,'console.log(JSON.stringify({gaps:2}))',done);
  assert.ok((await supervisedCommand(['doctor','--run',blocked.run])).alternatives.length > 0);
  mkdirSync(join(blocked.run,'.lock'));
  writeFileSync(join(blocked.run,'.lock','owner.json'),JSON.stringify({pid:process.pid,host:hostname(),token:'other'}));
  const doctor = await supervisedCommand(['doctor','--run',blocked.run]);
  assert.equal(doctor.args,null);
  assert.equal(doctor.alternatives,undefined);
  assert.match(doctor.action,/Wait/);
});

test('doctor treats a v0.2.0 check that the run time limit stopped as no result, and keeps blaming a real timeout',async t=>{
  const {config} = fixture(t,{maxRepairs:0,replayCases:[],loopCheck:nodeCheck('process.exit(1)')});
  const blocked = await buildAs(config,fixedApp,done);
  const saved = state(blocked.run);
  saved.baselineCheck.reason = saved.baselineCheck.reason.replace(/\(exit [^)]*\)/,'(exit timeout)');
  writeFileSync(join(blocked.run,'state.json'),JSON.stringify(saved));
  const exitFile = join(/Evidence: (.+)$/.exec(saved.baselineCheck.reason)[1],'exit.json');
  const exit = JSON.parse(readFileSync(exitFile));
  for (const [offset,blamed] of [[-60000,true],[1000,false]]) {
    writeFileSync(exitFile,JSON.stringify({...exit,finished:new Date(saved.deadline+offset).toISOString()}));
    const doctor = await supervisedCommand(['doctor','--run',blocked.run]);
    assert.equal(/also fails on the unchanged project/.test(doctor.action),blamed);
    if (!blamed) assert.deepEqual(doctor.args,['recheck',blocked.run]);
  }
});

// Passes only on a changed app, as a check for a missing feature does.
const wantsChange = nodeCheck("process.exit(require('fs').readFileSync('src/app.mjs','utf8').includes('gaps:1')?1:0)");

test('a failed replay case goes to repair when the project check passed on the candidate',async t=>{
  const {config} = fixture(t,{maxRepairs:1,loopCheck:wantsChange});
  const repair = await buildAs(config,'console.log(JSON.stringify({gaps:2}))',done);
  assert.equal(repair.stage,'repair');
  assert.equal(state(repair.run).baselineCheck,undefined);
});

test('doctor does not blame a project check that passed on the candidate in a run saved by v0.2.0',async t=>{
  const {config} = fixture(t,{maxRepairs:0,loopCheck:wantsChange});
  const blocked = await buildAs(config,'console.log(JSON.stringify({gaps:2}))',done);
  const saved = state(blocked.run);
  assert.deepEqual(saved.verification.results.map(r => r.passed),[true,false]);
  saved.baselineCheck = {passed:false,reason:'The check fails on the unchanged project (exit 1), so it cannot judge a candidate. Evidence: '+blocked.run};
  writeFileSync(join(blocked.run,'state.json'),JSON.stringify(saved));
  const doctor = await supervisedCommand(['doctor','--run',blocked.run]);
  assert.doesNotMatch(doctor.action,/also fails on the unchanged project/);
  assert.deepEqual(doctor.args,['recheck',blocked.run]);
});

test('an interrupted project check starts no replay case, and doctor names the interruption and the missing review',async t=>{
  const marker = stoppedMarker(t), log = marker+'.log';
  const record = body => nodeCheck(`const fs=require('fs');const up=fs.existsSync(${JSON.stringify(marker)});${body}`);
  const {config} = fixture(t,{maxRepairs:1,acceptanceReview:true,
    loopCheck:record("if(!up){process.kill(process.ppid,'SIGINT');setTimeout(()=>{},60000)}"),
    replayCases:[{id:'gaps',input:'retained.json',command:record(`fs.appendFileSync(${JSON.stringify(log)},'case ');console.log(JSON.stringify({gaps:4}))`),assert:{gaps:4}}]});
  const first = await startSupervised(config);
  const stage = await respond(await respond(first,finding),plan);
  writeFileSync(join(stage.workspace,'src/app.mjs'),fixedApp);
  rmSync(log,{force:true});
  const blocked = await respond(stage,done);
  assert.equal(blocked.status,'blocked');
  assert.equal(blocked.reason,'The check on the candidate was interrupted.');
  assert.equal(existsSync(log),false,'no replay case ran');
  const doctor = await supervisedCommand(['doctor','--run',blocked.run]);
  assert.match(doctor.action,/interrupted/);
  assert.doesNotMatch(doctor.action,/failed/);
  assert.match(doctor.action,/without an acceptance review/);
  // The recheck itself can be interrupted too, and says so.
  const again = await recheckSupervised(blocked.run);
  assert.equal(again.status,'blocked');
  assert.equal(again.reason,'The check on the candidate was interrupted.');
  writeFileSync(marker,'');
  const finished = await recheckSupervised(blocked.run);
  assert.equal(finished.status,'implemented');
  assert.equal(state(blocked.run).acceptance.ran,false);
});

test('doctor reads two more v0.2.0 results as no result: a check that never started and an interrupted plan check',async t=>{
  const {config} = fixture(t,{maxRepairs:0,replayCases:[],loopCheck:nodeCheck('process.exit(1)')});
  const blocked = await buildAs(config,fixedApp,done);
  const saved = state(blocked.run), advice = async () => (await supervisedCommand(['doctor','--run',blocked.run])).action;
  assert.match(await advice(),/also fails on the unchanged project/);
  const evidence = /Evidence: (.+)$/.exec(saved.baselineCheck.reason)[1], result = join(evidence,'..','result.json');
  saved.baselineCheck.reason = saved.baselineCheck.reason.replace('(exit 1)','(exit unknown)');
  writeFileSync(join(blocked.run,'state.json'),JSON.stringify(saved));
  assert.match(await advice(),/also fails on the unchanged project/);
  rmSync(join(evidence,'exit.json'));
  const row = JSON.parse(readFileSync(result));
  row.results[0].error = 'Elapsed time limit reached';
  chmodSync(result,0o644);
  writeFileSync(result,JSON.stringify(row));
  assert.doesNotMatch(await advice(),/also fails on the unchanged project/);

  const planned = await build2(fixture(t,{maxRepairs:0}).config,planWith(nodeCheck('process.exit(1)')));
  const old = state(planned.run), doctor = async () => (await supervisedCommand(['doctor','--run',planned.run]));
  assert.match((await doctor()).action,/plan check failed/);
  old.planChecks[0].after.exit = 'interrupted';
  writeFileSync(join(planned.run,'state.json'),JSON.stringify(old));
  assert.match((await doctor()).action,/plan check was interrupted/);
  assert.deepEqual((await doctor()).args,['recheck',planned.run]);
});

test('a repair that breaks a project check which passed earlier in the run goes back to repair',async t=>{
  const {config} = fixture(t,{maxRepairs:2,loopCheck:wantsChange});
  const repair = await buildAs(config,'console.log(JSON.stringify({gaps:2}))',done);
  assert.equal(repair.stage,'repair');
  writeFileSync(join(repair.workspace,'src/app.mjs'),"/* gaps:1 */ console.log(JSON.stringify({gaps:4}))");
  const again = await respond(repair,done);
  assert.equal(again.stage,'repair');
  assert.deepEqual(state(again.run).verification.results.map(r => r.passed),[false,true]);
  assert.equal(state(again.run).baselineCheck,undefined);
  writeFileSync(join(again.workspace,'src/app.mjs'),fixedApp);
  assert.equal((await respond(again,done)).status,'implemented');
});

test('after a recheck really failed, doctor no longer speaks of an interruption saved by v0.2.0',async t=>{
  const {config} = fixture(t,{maxRepairs:0,replayCases:[],loopCheck:nodeCheck('process.exit(1)')});
  const blocked = await buildAs(config,fixedApp,done);
  const saved = state(blocked.run), advice = async () => (await supervisedCommand(['doctor','--run',blocked.run])).action;
  saved.reason = saved.baselineCheck.reason = saved.baselineCheck.reason.replace('(exit 1)','(exit interrupted)');
  writeFileSync(join(blocked.run,'state.json'),JSON.stringify(saved));
  assert.match(await advice(),/interrupted/);
  assert.equal((await recheckSupervised(blocked.run)).status,'blocked');
  assert.match(await advice(),/^Inspect the failed checks/);
});

test('loop commands reject unrelated options before reading a profile or changing a run', async t => {
  const {config, project} = fixture(t, {loopCheck:['{node}', '-e', 'process.exit(1)']});
  const wrongStart = ['start',config,'--supervised','--check'];
  await assert.rejects(supervisedCommand(wrongStart), /--check.*loop doctor/);
  assert.equal(existsSync(join(project,'.mnmx')),false);
  await assert.rejects(supervisedCommand(['doctor',config,'--goal','absent']), /--goal.*loop start/);
  await assert.rejects(supervisedCommand(['next-goal',config,'--retry','absent']), /--retry.*loop start/);
  assert.equal((await supervisedCommand(['doctor',config,'--check'])).checks.verification,false);

  const first = await supervisedCommand(['start',config,'--supervised','--goal','quality']);
  const state = join(first.run,'state.json'), before = readFileSync(state);
  for (const [action,flag,...values] of [
    ['next','--from','unused'], ['continue','--smoke'], ['apply','--check'],
    ['land','--to','elsewhere'], ['respond','--project',project],
    ['template','--file','unused'], ['apply-early','--live'],
    ['request-data','--file','unused'], ['supply-data','--usage','unused'],
    ['series','--keep-days','0'], ['link-outcome','--commit','123'],
  ]) {
    await assert.rejects(supervisedCommand([action,first.run,flag,...values]), new RegExp(flag));
  }
  await assert.rejects(supervisedCommand(['prune','--project',project,'--check']), /--check/);
  await assert.rejects(supervisedCommand(['doctor','--run',first.run,'--check']), /doctor --run/);
  await assert.rejects(supervisedCommand(['continue',first.run,'--driver=']), /--driver/);
  assert.equal((await supervisedCommand(['doctor','--run',first.run])).stage, 'review');
  assert.deepEqual(readFileSync(state),before);
});
