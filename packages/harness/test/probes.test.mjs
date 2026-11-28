import {test} from 'node:test';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,rmSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {run,resume,report,compare} from '../src/harness.mjs';
import {manifest,read} from '../src/storage.mjs';
import {responseSchema} from '../src/contracts.mjs';
function fixture(t,{states=[{value:1,keep:0},{value:1,keep:1}],proposals,interrupt=false,evidenceRetries=2}={}){
 const root=mkdtempSync(join(tmpdir(),'mnmx-probes-test-'));t.after(()=>rmSync(root,{recursive:true,force:true}));for(const d of ['bundle','checks','original'])mkdirSync(join(root,d));
 const goal={id:'behavior',statement:'Values behave correctly',owner:'op:test',nextReview:{on:'review'},hold:{max:0},measure:{demonstrated:true},acceptance:{value:'The public value must equal one and keep must equal one.'}};
 writeFileSync(join(root,'bundle/goals.json'),JSON.stringify([goal]));writeFileSync(join(root,'original/value.json'),JSON.stringify({value:1,keep:1}));
 for(const split of ['visible','heldout'])writeFileSync(join(root,'checks',split+'.json'),JSON.stringify([{id:split,goalId:'behavior',entryId:'value',scenario:'public value',expected:'one'}]));
 writeFileSync(join(root,'checks/check.mjs'),`import {readFileSync} from 'node:fs';const v=JSON.parse(readFileSync(process.argv[2]+'/value.json'));console.log(JSON.stringify([{id:process.argv[3],goalId:'behavior',entryId:'value',status:v.value===1?'pass':'fail',detail:'value='+v.value}]));`);
 const source=`import {readFileSync} from 'node:fs';const v=JSON.parse(readFileSync(process.argv[2]+'/value.json'));console.log(JSON.stringify({status:v.keep===1?'pass':'fail',detail:'keep='+v.keep}));`;
 proposals??=[{classification:'explicit',probe:'keep.mjs',source}];
 const finding={goalId:'behavior',entryId:'value',requirementQuote:goal.acceptance.value,expected:'keep=1',observed:'keep=0',scopeJustification:'The acceptance explicitly requires keep=1.'};
 const adapter=join(root,'adapter.mjs');writeFileSync(adapter,`import {readFileSync,writeFileSync,appendFileSync,existsSync} from 'node:fs';const r=JSON.parse(readFileSync(process.argv[2]));appendFileSync(${JSON.stringify(join(root,'calls'))},r.kind+'\\n');const states=${JSON.stringify(states)},proposals=${JSON.stringify(proposals)};if(r.kind==='review'){const findings=r.attempt===0?proposals.map(({source,...p})=>({...${JSON.stringify(finding)},...p})):[];if(r.attempt===0)for(const p of proposals)if(p.source&&p.probe&&!p.probe.includes('..'))writeFileSync(r.probes+'/'+p.probe,p.source);writeFileSync(r.responsePath,JSON.stringify({requestHash:r.requestHash,summary:'QUARANTINE_SECRET must never enter repair feedback',verdict:findings.length?'fail':'pass',findings}));}else{const marker=${JSON.stringify(join(root,'interrupted'))};if(${interrupt}&&r.kind==='repair'&&!existsSync(marker)){writeFileSync(marker,'yes');writeFileSync(r.workspace+'/partial','preserved');process.exit(9);}writeFileSync(r.workspace+'/value.json',JSON.stringify(states[r.attempt]));writeFileSync(r.responsePath,JSON.stringify({requestHash:r.requestHash,summary:'built'}));}`);
 const config={version:1,bundle:'./bundle',checks:{root:'./checks',...Object.fromEntries(['visible','heldout'].map(s=>[s,[{id:s,cases:s+'.json',command:[process.execPath,'{checks}/check.mjs','{candidate}',s]}]]))},agents:{builder:{type:'command',command:[process.execPath,adapter,'{request}']},reviewer:{type:'command',command:[process.execPath,adapter,'{request}']}},reviewerProbes:{original:'./original',timeoutMs:3000,repetitions:2,evidenceRetries},maxRepairs:states.length-1,agentTimeoutMs:5000,checkTimeoutMs:5000};
 const configPath=join(root,'config.json');writeFileSync(configPath,JSON.stringify(config));return {root,configPath,output:join(root,'run'),source};
}
test('admitted probes persist, catch regressions despite fresh reviewer pass, replay all versions and resume',async t=>{
 const f=fixture(t,{states:[{value:1,keep:0},{value:0,keep:1},{value:1,keep:0}]});const r=await run(f.configPath,f.output);assert.equal(r.status,'exhausted');assert.equal(r.acceptedProbes.length,1);assert.equal(r.totalAttempts,3);const id=r.acceptedProbes[0].id;
 assert.deepEqual(r.attempts.map(a=>a.corpus[0].status),['fail','pass','fail']);assert.equal(r.attempts[2].rawReviewVerdict,'pass');assert.equal(r.attempts[2].reviewVerdict,'fail');assert.equal(r.attempts[2].passed,false);assert.deepEqual(r.transitions[0].probes.repaired,[id]);assert.deepEqual(r.transitions[1].probes.regressed,[id]);
 const feedback=read(join(f.output,'attempts/1/build/execution-0000/request.json'));assert.equal(feedback.feedback.retainedChecks[0].id,id);assert.equal(feedback.feedback.retainedChecks[0].source,f.source);assert.equal(JSON.stringify(feedback).includes('QUARANTINE_SECRET'),false);assert.equal(JSON.stringify(feedback).includes('heldout'),false);
 const before=manifest(join(f.output,'attempts'));await resume(f.output);assert.deepEqual(manifest(join(f.output,'attempts')),before);const initial=read(join(f.output,'attempts/0/build/execution-0000/request.json'));assert.equal(initial.feedback,undefined);assert.equal(initial.reference,undefined);assert.equal(initial.probes,undefined);
});
test('ambiguous findings quarantine without execution or contaminating repair feedback',async t=>{
 const sentinel=join(tmpdir(),'never-execute-'+Math.random());t.after(()=>rmSync(sentinel,{force:true}));const bad=`import {writeFileSync} from 'node:fs';writeFileSync(${JSON.stringify(sentinel)},'bad');console.log('{}');`;
 const f=fixture(t,{states:[{value:0,keep:0},{value:1,keep:0}],proposals:[{classification:'ambiguous',probe:'ambiguous.mjs',source:bad},{classification:'out-of-scope',probe:null,observed:'PRIVATE_FINDING_TEXT'}]});const r=await run(f.configPath,f.output);assert.equal(r.status,'pass');assert.equal(r.quarantineCount,2);assert.equal(r.acceptedProbes.length,0);assert.ok(r.qualification);assert.equal(existsSync(sentinel),false);const feedback=read(join(f.output,'attempts/1/build/execution-0000/request.json')).feedback;assert.deepEqual(feedback.reviewFindings,[]);assert.equal(JSON.stringify(feedback).includes('PRIVATE_FINDING_TEXT'),false);assert.equal(JSON.stringify(feedback).includes('QUARANTINE_SECRET'),false);
});
test('original-failing probes do not promote upstream defects into feedback',async t=>{
 const f=fixture(t,{states:[{value:0,keep:0},{value:1,keep:0}],proposals:[{classification:'explicit',probe:'wrong.mjs',source:`console.log(JSON.stringify({status:'fail',detail:'both fail'}));`}]});const r=await run(f.configPath,f.output);assert.equal(r.status,'pass');assert.equal(r.attempts[0].quarantined[0].reason,'original-failed');assert.equal(r.acceptedProbes.length,0);assert.deepEqual(read(join(f.output,'attempts/1/build/execution-0000/request.json')).feedback.reviewFindings,[]);
});
test('missing, escaping, crashing, malformed and flaky probes cannot create clean acceptance',async t=>{
 const marker=join(tmpdir(),'flaky-probe-'+Math.random());t.after(()=>rmSync(marker,{force:true}));const f=fixture(t,{states:[{value:1,keep:0}],evidenceRetries:0,proposals:[{classification:'explicit',probe:'missing.mjs'},{classification:'explicit',probe:'../escape.mjs'},{classification:'explicit',probe:'crash.mjs',source:'throw Error("probe bug")'},{classification:'explicit',probe:'shape.mjs',source:'console.log(JSON.stringify({status:"pass"}))'},{classification:'explicit',probe:'flaky.mjs',source:`import {existsSync,writeFileSync} from 'node:fs';const p=${JSON.stringify(marker)};const exists=existsSync(p);writeFileSync(p,'yes');console.log(JSON.stringify({status:exists?'fail':'pass',detail:'flaky'}));`}]});await assert.rejects(run(f.configPath,f.output),{code:'EVIDENCE_INCOMPLETE'});const r=report(f.output);assert.equal(r.status,'evidence-incomplete');assert.equal(r.totalAttempts,0);assert.equal(r.acceptedProbes.length,0);assert.equal(r.pendingEvidence[0].quarantined.length,5);assert.equal(r.pendingEvidence[0].quarantined[4].reason,'unreliable-probe');
});
test('target mutation invalidates proposals without changing originals or candidates',async t=>{
 const source=`import {writeFileSync} from 'node:fs';writeFileSync(process.argv[2]+'/value.json','{}');console.log(JSON.stringify({status:'pass',detail:'mutated target'}));`;const f=fixture(t,{states:[{value:1,keep:0}],evidenceRetries:0,proposals:[{classification:'explicit',probe:'mutate.mjs',source}]});await assert.rejects(run(f.configPath,f.output),{code:'EVIDENCE_INCOMPLETE'});const r=report(f.output);assert.equal(r.pendingEvidence[0].quarantined[0].reason,'unreliable-probe');assert.deepEqual(read(join(f.root,'original/value.json')),{value:1,keep:1});assert.deepEqual(read(join(f.output,'attempts/0/freeze/execution-0000/candidate/value.json')),{value:1,keep:0});
});
test('resume preserves admitted probe evidence and rejects tampering',async t=>{
 const f=fixture(t,{interrupt:true});await assert.rejects(run(f.configPath,f.output),/Process failed/);const stage=join(f.output,'attempts/0/validation'),before=manifest(stage);const r=await resume(f.output);assert.equal(r.status,'pass');assert.equal(r.repairSuccess,true);assert.deepEqual(manifest(stage),before);writeFileSync(r.acceptedProbes[0].sourcePath,'console.log("changed")');assert.throws(()=>report(f.output),/Sealed stage changed/);
});
test('reference inputs are pinned and output schema binds the exact request hash',async t=>{
 const f=fixture(t);await run(f.configPath,f.output);writeFileSync(join(f.root,'original/value.json'),'{}');await assert.rejects(resume(f.output),/Frozen files changed/);assert.deepEqual(responseSchema('build',{requestHash:'abc'}).properties.requestHash,{type:'string',const:'abc'});const schema=read(join(f.output,'attempts/0/review/execution-0000/response-schema.json'));assert.equal(schema.properties.findings.items.anyOf[0].properties.goalId.const,'behavior');assert.equal(schema.properties.findings.items.anyOf[0].properties.requirementQuote.const,'The public value must equal one and keep must equal one.');
});

function evidenceAdapter(f,mode){
 const finding={goalId:'behavior',entryId:'value',requirementQuote:'The public value must equal one and keep must equal one.',expected:'keep=1',observed:'keep=0',scopeJustification:'Explicit keep requirement',classification:'explicit',probe:'keep.mjs'};
 writeFileSync(join(f.root,'adapter.mjs'),`import {readFileSync,writeFileSync,appendFileSync,existsSync} from 'node:fs';const r=JSON.parse(readFileSync(process.argv[2]));appendFileSync(${JSON.stringify(join(f.root,'calls'))},JSON.stringify({kind:r.kind,attempt:r.attempt,round:r.evidenceRound??null})+'\\n');if(r.kind!=='review'){writeFileSync(r.workspace+'/value.json',JSON.stringify({value:1,keep:r.attempt?1:0}));writeFileSync(r.responsePath,JSON.stringify({requestHash:r.requestHash,summary:'built'}));}else{let findings=[];if(r.attempt===0){const good=${JSON.stringify(finding)};if(${JSON.stringify(mode)}==='resume'){if(!existsSync(${JSON.stringify(join(f.root,'enable-valid'))})){good.probe='missing.mjs';findings=[good];}else {writeFileSync(r.probes+'/keep.mjs',${JSON.stringify(f.source)});findings=[good];}}else if(r.evidenceRound===0){writeFileSync(r.probes+'/keep.mjs',${JSON.stringify(f.source)});findings=${JSON.stringify(mode)}==='retain'?[good,{...good,probe:'missing.mjs',observed:'invalid-extra'}, {...good,classification:'ambiguous',probe:null,observed:'QUARANTINED_PRIVATE'}]:[{...good,probe:'missing.mjs'}];}else if(${JSON.stringify(mode)}!=='retain'){writeFileSync(r.probes+'/keep.mjs',${JSON.stringify(f.source)});findings=[good];}}writeFileSync(r.responsePath,JSON.stringify({requestHash:r.requestHash,summary:'Corrected evidence, or withdrew unsupported extra finding',verdict:findings.length?'fail':'pass',findings}));}`);
}
test('review evidence is corrected on the same artifact without spending a builder repair',async t=>{
 const f=fixture(t);evidenceAdapter(f,'correct');const r=await run(f.configPath,f.output);assert.equal(r.status,'pass');assert.equal(r.totalAttempts,2);assert.equal(r.evidenceRetries,1);assert.equal(r.attempts[0].evidenceRounds.length,2);
 const calls=readFileSync(join(f.root,'calls'),'utf8').trim().split('\n').map(JSON.parse);assert.deepEqual(calls.map(x=>[x.kind,x.attempt,x.round]),[['build',0,null],['review',0,0],['review',0,1],['repair',1,null],['review',1,0]]);
 const corrected=read(join(f.output,'attempts/0/evidence-review-1/execution-0000/request.json'));assert.equal(corrected.kind,'review');assert.equal(corrected.evidenceFeedback.blocking[0].reason,'invalid-probe');assert.equal(corrected.evidenceFeedback.blocking[0].finding.probe,'missing.mjs');assert.equal(corrected.evidenceFeedback.blocking[0].source,null);assert.deepEqual(read(join(corrected.candidate,'value.json')),{value:1,keep:0});
});
test('exhausted evidence budget stops without rebuilding; resume appends a bounded correction batch',async t=>{
 const f=fixture(t,{evidenceRetries:1});evidenceAdapter(f,'resume');await assert.rejects(run(f.configPath,f.output),{code:'EVIDENCE_INCOMPLETE'});assert.equal(read(join(f.output,'status.json')).status,'evidence-incomplete');assert.equal(report(f.output).status,'evidence-incomplete');assert.equal(existsSync(join(f.output,'attempts/1')),false);
 const prior=manifest(join(f.output,'attempts/0/evidence-review-1')),initial=manifest(join(f.output,'attempts/0/build'));writeFileSync(join(f.root,'enable-valid'),'yes');const r=await resume(f.output);assert.equal(r.status,'pass');assert.equal(r.attempts[0].evidenceRounds.length,3);assert.deepEqual(manifest(join(f.output,'attempts/0/evidence-review-1')),prior);assert.deepEqual(manifest(join(f.output,'attempts/0/build')),initial);assert.ok(existsSync(join(f.output,'attempts/0/evidence-review-2/execution-0000/response.json')));
});
test('correction cannot erase prior admissions and quarantine history reaches reviewers only',async t=>{
 const f=fixture(t);evidenceAdapter(f,'retain');const r=await run(f.configPath,f.output);assert.equal(r.status,'pass');assert.equal(r.acceptedProbes.length,1);assert.equal(r.attempts[0].rawReviewVerdict,'pass');assert.equal(r.attempts[0].reviewVerdict,'fail');assert.equal(r.attempts[0].acceptedProbeIds.length,1);
 const correction=read(join(f.output,'attempts/0/evidence-review-1/execution-0000/request.json'));assert.equal(correction.priorAcceptedProbes.length,1);assert.equal(correction.priorQuarantines.length,2);assert.equal(correction.evidenceFeedback.blocking.length,1);
 const repair=read(join(f.output,'attempts/1/build/execution-0000/request.json'));assert.equal(repair.feedback.retainedChecks.length,1);assert.equal(JSON.stringify(repair).includes('QUARANTINED_PRIVATE'),false);assert.equal(repair.priorQuarantines,undefined);
 const nextReview=read(join(f.output,'attempts/1/review/execution-0000/request.json'));assert.equal(nextReview.priorQuarantines.length,2);assert.equal(nextReview.priorQuarantines[1].id,correction.priorQuarantines[1].id);
 const before=manifest(join(f.output,'attempts'));await resume(f.output);assert.deepEqual(manifest(join(f.output,'attempts')),before);
});
test('interrupted correction and evidence-summary crash windows resume without repeating completed work',async t=>{
 const f=fixture(t);evidenceAdapter(f,'correct');const path=join(f.root,'adapter.mjs'),old=readFileSync(path,'utf8');const marker=join(f.root,'correction-interrupted');writeFileSync(path,old.replace('let findings=[];',`if(r.evidenceRound===1&&!existsSync(${JSON.stringify(marker)})){writeFileSync(${JSON.stringify(marker)},'yes');writeFileSync(r.probes+'/partial.mjs','// retained partial evidence');process.exit(9);}let findings=[];`));
 await assert.rejects(run(f.configPath,f.output),/Process failed/);const failed=join(f.output,'attempts/0/evidence-review-1/execution-0000'),before=manifest(failed);const r=await resume(f.output);assert.equal(r.status,'pass');assert.deepEqual(manifest(failed),before);assert.ok(existsSync(join(f.output,'attempts/0/evidence-review-1/execution-0001')));
 const calls=readFileSync(join(f.root,'calls'),'utf8');rmSync(join(f.output,'attempts/0/evidence/complete.json'));rmSync(join(f.output,'attempts/0/result.json'));const recovered=await resume(f.output);assert.equal(recovered.status,'pass');assert.equal(readFileSync(join(f.root,'calls'),'utf8'),calls);
});

test('failure-class repairs use admitted evidence without quarantined or withheld case content',async t=>{
 const source=`import {readFileSync} from 'node:fs';const v=JSON.parse(readFileSync(process.argv[2]+'/value.json'));console.log(JSON.stringify({status:v.keep===1?'pass':'fail',detail:'keep='+v.keep}));`;
 const f=fixture(t,{states:[{value:0,keep:0},{value:1,keep:1}],proposals:[{classification:'explicit',probe:'keep.mjs',source},{classification:'ambiguous',probe:null,observed:'QUARANTINED_SIBLING_SECRET'}]});
 const config=read(f.configPath);config.repairStrategy='failure-class';writeFileSync(f.configPath,JSON.stringify(config));const hidden=join(f.root,'checks/heldout.json'),cases=read(hidden);cases[0].scenario='WITHHELD_SCENARIO_SECRET';writeFileSync(hidden,JSON.stringify(cases));
 const result=await run(f.configPath,f.output);assert.equal(result.status,'pass');assert.equal(result.quarantineCount,1);assert.equal(result.acceptedProbes.length,1);
 const r=read(join(f.output,'attempts/1/build/execution-0000/request.json')),text=JSON.stringify(r);assert.equal(r.repairStrategy,'failure-class');assert.match(r.feedback.instructions,/underlying failure class/);assert.equal(r.feedback.reviewFindings.length,1);assert.equal(r.feedback.retainedChecks.length,1);assert.equal(r.feedback.retainedChecks[0].source,source);
 for(const secret of ['QUARANTINED_SIBLING_SECRET','QUARANTINE_SECRET','WITHHELD_SCENARIO_SECRET'])assert.equal(text.includes(secret),false);assert.equal(r.priorQuarantines,undefined);assert.equal(r.reference,undefined);assert.equal(r.probes,undefined);
});

test('explicit visible repair probes deliver passing and failing sources only to repairs',async t=>{
 const source=`import {readFileSync} from 'node:fs';const v=JSON.parse(readFileSync(process.argv[2]+'/value.json'));console.log(JSON.stringify({status:v.keep===1?'pass':'fail',detail:'keep='+v.keep}));`;
 const f=fixture(t,{states:[{value:0,keep:0},{value:1,keep:1}],proposals:[{classification:'explicit',probe:'keep.mjs',source},{classification:'ambiguous',probe:null,observed:'PRIVATE_QUARANTINE_MARKER'}]});
 const checks=join(f.root,'checks'),registry=read(join(checks,'visible.json'));registry.push({...registry[0],id:'visible-pass',scenario:'nonnegative value'});writeFileSync(join(checks,'visible.json'),JSON.stringify(registry));writeFileSync(join(checks,'check.mjs'),`import{readFileSync}from'node:fs';const v=JSON.parse(readFileSync(process.argv[2]+'/value.json')),split=process.argv[3];const rows=[{id:split,goalId:'behavior',entryId:'value',status:v.value===1?'pass':'fail',detail:String(v.value)}];if(split==='visible')rows.push({id:'visible-pass',goalId:'behavior',entryId:'value',status:v.value>=0?'pass':'fail',detail:'nonnegative'});console.log(JSON.stringify(rows));`);
 const hashText=text=>createHash('sha256').update(text).digest('hex');const failSource='// FAILING_VISIBLE_SOURCE\n'+source,passSource='// PASSING_VISIBLE_SOURCE\nconsole.log(JSON.stringify({status:"pass",detail:"nonnegative"}));';writeFileSync(join(checks,'fail-seed.mjs'),failSource);writeFileSync(join(checks,'pass-seed.mjs'),passSource);writeFileSync(join(checks,'withheld.mjs'),'PRIVATE_WITHHELD_SOURCE');
 const config=read(f.configPath);config.repairStrategy='failure-class';config.repairNetworkAccess=true;config.repairChecks=[{id:'visible',goalId:'behavior',entryId:'value',file:'fail-seed.mjs',sha256:hashText(failSource)},{id:'visible-pass',goalId:'behavior',entryId:'value',file:'pass-seed.mjs',sha256:hashText(passSource)}];writeFileSync(f.configPath,JSON.stringify(config));
 const result=await run(f.configPath,f.output);assert.equal(result.status,'pass');assert.deepEqual(result.visibleRepairCheckIds,['visible','visible-pass']);assert.equal(result.repairNetworkAccess,true);
 const r=read(join(f.output,'attempts/1/build/execution-0000/request.json'));assert.equal(r.repairNetworkAccess,true);assert.equal(r.feedback.retainedChecks.length,3);const fail=r.feedback.retainedChecks.find(p=>p.id==='visible'),pass=r.feedback.retainedChecks.find(p=>p.id==='visible-pass');assert.deepEqual([fail.source,fail.status,fail.failing],[failSource,'fail',true]);assert.deepEqual([pass.source,pass.status,pass.failing],[passSource,'pass',false]);assert.equal(fail.sha256,hashText(failSource));
 for(const p of ['attempts/0/build','attempts/0/review','attempts/1/review']){const text=readFileSync(join(f.output,p,'execution-0000/request.json'),'utf8');assert.equal(text.includes('FAILING_VISIBLE_SOURCE'),false);assert.equal(text.includes('PASSING_VISIBLE_SOURCE'),false);assert.equal(JSON.parse(text).repairNetworkAccess,undefined);}
 for(const marker of ['PRIVATE_WITHHELD_SOURCE','PRIVATE_QUARANTINE_MARKER'])assert.equal(JSON.stringify(r).includes(marker),false);
 const before=manifest(join(f.output,'attempts'));await resume(f.output);assert.deepEqual(manifest(join(f.output,'attempts')),before);
});

test('visible sources and admitted probes with the same identity are delivered once',async t=>{
 const f=fixture(t);const digest=s=>createHash('sha256').update(s).digest('hex'),id='review-'+digest(JSON.stringify(['behavior','value',digest(f.source)])).slice(0,24),checks=join(f.root,'checks'),registry=read(join(checks,'visible.json'));registry.push({...registry[0],id});writeFileSync(join(checks,'visible.json'),JSON.stringify(registry));writeFileSync(join(checks,'seed.mjs'),f.source);writeFileSync(join(checks,'check.mjs'),`import{readFileSync}from'node:fs';const v=JSON.parse(readFileSync(process.argv[2]+'/value.json')),s=process.argv[3];const rows=[{id:s,goalId:'behavior',entryId:'value',status:v.value===1?'pass':'fail',detail:'value'}];if(s==='visible')rows.push({id:${JSON.stringify(id)},goalId:'behavior',entryId:'value',status:v.keep===1?'pass':'fail',detail:'keep'});console.log(JSON.stringify(rows));`);const c=read(f.configPath);c.repairChecks=[{id,goalId:'behavior',entryId:'value',file:'seed.mjs',sha256:digest(f.source)}];writeFileSync(f.configPath,JSON.stringify(c));const result=await run(f.configPath,f.output);assert.equal(result.status,'pass');const checksDelivered=read(join(f.output,'attempts/1/build/execution-0000/request.json')).feedback.retainedChecks;assert.equal(checksDelivered.length,1);assert.equal(checksDelivered[0].id,id);assert.equal(checksDelivered[0].status,'fail');assert.equal(checksDelivered[0].failing,true);assert.equal(checksDelivered[0].origin,'visible-and-reviewer');
});

test('repairs execute seeded and admitted checks from a bound in-workspace manifest',async t=>{
 const f=fixture(t),checks=join(f.root,'checks'),id='../../escape/case id',seed='// Unicode Ω retained exactly\n'+f.source,digest=s=>createHash('sha256').update(s).digest('hex');const registry=read(join(checks,'visible.json'));registry.push({...registry[0],id});writeFileSync(join(checks,'visible.json'),JSON.stringify(registry));writeFileSync(join(checks,'seed.mjs'),seed);writeFileSync(join(checks,'withheld-only.mjs'),'WITHHELD_NEVER_MATERIALIZE');writeFileSync(join(checks,'check.mjs'),`import{readFileSync}from'node:fs';const v=JSON.parse(readFileSync(process.argv[2]+'/value.json')),s=process.argv[3];const rows=[{id:s,goalId:'behavior',entryId:'value',status:v.value===1?'pass':'fail',detail:'value'}];if(s==='visible')rows.push({id:${JSON.stringify(id)},goalId:'behavior',entryId:'value',status:v.keep===1?'pass':'fail',detail:'keep'});console.log(JSON.stringify(rows));`);const config=read(f.configPath);config.repairChecks=[{id,goalId:'behavior',entryId:'value',file:'seed.mjs',sha256:digest(seed)}];writeFileSync(f.configPath,JSON.stringify(config));
 const adapter=join(f.root,'adapter.mjs'),code=readFileSync(adapter,'utf8'),execute=`if(r.kind==='repair'){const m=JSON.parse(readFileSync(r.repairCheckManifest.path));const outcomes=m.checks.map(c=>{if(c.command[2]!==r.workspace||!/^\\d{4}-[a-f0-9]{16}\\.mjs$/.test(c.file))throw Error('Unsafe executable mapping');const p=spawnSync(c.command[0],c.command.slice(1),{encoding:'utf8'});if(p.status!==0)throw Error(p.stderr);return {id:c.id,...JSON.parse(p.stdout)};});writeFileSync(r.workspace+'/executed-checks.json',JSON.stringify(outcomes));}`;writeFileSync(adapter,"import {spawnSync} from 'node:child_process';\n"+code.replace("writeFileSync(r.workspace+'/value.json',JSON.stringify(states[r.attempt]));", "writeFileSync(r.workspace+'/value.json',JSON.stringify(states[r.attempt]));"+execute));
 const result=await run(f.configPath,f.output);assert.equal(result.status,'pass');const dir=join(f.output,'attempts/1/build/execution-0000'),r=read(join(dir,'request.json')),m=read(r.repairCheckManifest.path);assert.equal(m.checks.length,2);assert.equal(r.repairCheckManifest.sha256,digest(readFileSync(r.repairCheckManifest.path)));assert.deepEqual(manifest(join(dir,'workspace/repair-checks')),r.repairCheckManifest.files);assert.match(r.feedback.instructions,/Read .*repair-checks\/manifest.json and execute every checks\[\]\.command/);
 const {requestHash,...bound}=r;assert.equal(requestHash,digest(JSON.stringify(bound)));for(const c of r.feedback.retainedChecks){assert.equal(readFileSync(c.path,'utf8'),c.source);assert.equal(c.sha256,digest(c.source));assert.deepEqual(c.command,[process.execPath,c.path,r.workspace]);const entry=m.checks.find(e=>e.id===c.id);assert.equal(entry.goalId,c.goalId);assert.equal(entry.entryId,c.entryId);assert.equal(entry.sha256,c.sha256);assert.deepEqual(entry.command,c.command);assert.equal(entry.status,'fail');assert.equal(entry.failing,true);assert.match(c.path,/\/repair-checks\/\d{4}-[a-f0-9]{16}\.mjs$/);assert.equal(c.path.startsWith(r.workspace+'/'),false);}
 assert.deepEqual(read(join(result.attempts[1].candidate,'executed-checks.json')).map(c=>c.status),['pass','pass']);assert.equal(existsSync(join(result.attempts[1].candidate,'repair-checks')),false);assert.equal(JSON.stringify(m).includes('WITHHELD_NEVER_MATERIALIZE'),false);
 for(const phase of ['attempts/0/build','attempts/0/review','attempts/1/review']){const p=join(f.output,phase,'execution-0000');assert.equal(existsSync(join(p,'workspace/repair-checks')),false);assert.equal(read(join(p,'request.json')).repairCheckManifest,undefined);}
});

test('repair-check mutations are rejected and preserved; resume materializes pristine new files',async t=>{
 for(const mutation of ['program','manifest','addition']){const f=fixture(t),adapter=join(f.root,'adapter.mjs'),marker=join(f.root,'mutated-once'),code=readFileSync(adapter,'utf8');const mutate=`if(r.kind==='repair'&&!existsSync(${JSON.stringify(marker)})){writeFileSync(${JSON.stringify(marker)},'yes');${mutation==='program'?"writeFileSync(r.feedback.retainedChecks[0].path,'// altered');":mutation==='manifest'?"writeFileSync(r.repairCheckManifest.path,'{}');":"writeFileSync(r.repairCheckManifest.path.replace('manifest.json','extra.mjs'),'// added');"}writeFileSync(r.workspace+'/partial-repair.txt','preserved partial repair');}`;writeFileSync(adapter,code.replace("writeFileSync(r.workspace+'/value.json',JSON.stringify(states[r.attempt]));", "writeFileSync(r.workspace+'/value.json',JSON.stringify(states[r.attempt]));"+mutate));await assert.rejects(run(f.configPath,f.output),/Frozen files changed: .*repair-checks/);const failed=join(f.output,'attempts/1/build/execution-0000'),before=manifest(failed);assert.ok(existsSync(join(failed,'error.json')));assert.ok(existsSync(join(failed,'seal.json')));assert.equal(readFileSync(join(failed,'workspace/artifact/partial-repair.txt'),'utf8'),'preserved partial repair');const r=await resume(f.output);assert.equal(r.status,'pass');assert.deepEqual(manifest(failed),before);const next=read(join(f.output,'attempts/1/build/execution-0001/request.json'));assert.equal(readFileSync(next.feedback.retainedChecks[0].path,'utf8'),f.source);assert.deepEqual(manifest(join(f.output,'attempts/1/build/execution-0001/workspace/repair-checks')),next.repairCheckManifest.files);}
});

test('comparison replays shared and quarantined probes on both frozen finals and original',async t=>{
 const shared="console.log(JSON.stringify({status:'fail',detail:'also fails on original'}));";
 const a=fixture(t,{states:[{value:1,keep:0}],proposals:[{classification:'explicit',probe:'shared.mjs',source:shared}]});
 const b=fixture(t,{states:[{value:1,keep:1}],proposals:[{classification:'explicit',probe:'same.mjs',source:shared},{classification:'ambiguous',probe:null}]});
 for(const f of [a,b]){
  const adapter=join(f.root,'adapter.mjs');
  writeFileSync(adapter,readFileSync(adapter,'utf8').replace("if(r.kind==='review'){","if(r.kind==='review'){writeFileSync(r.probes+'/comparison/keep.mjs',"+JSON.stringify(f.source)+");"));
  assert.equal((await run(f.configPath,f.output)).status,'pass');
 }
 const prior=[a,b].map(f=>manifest(f.output));
 const dest=join(a.root,'comparison');
 const result=await compare(a.output,b.output,dest);
 assert.deepEqual(read(join(dest,'comparison.json')),result);
 assert.equal(result.probes.length,2);
 const finding=result.probes.find(p=>p.origins[0].disposition==='original-failed');
 assert.deepEqual(finding.origins.map(o=>o.run),['left','right']);
 assert.deepEqual(Object.values(finding.results).map(r=>r.status),['fail','fail','fail']);
 const coverage=result.probes.find(p=>p.origins[0].disposition==='coverage');
 assert.deepEqual(Object.values(coverage.results).map(r=>r.status),['pass','fail','pass']);
 assert.equal(coverage.results.left.observations.length,2);
 assert.equal(result.left.status,'pass');
 assert.equal(result.omissions[0].disposition,'ambiguous');
 assert.deepEqual([a,b].map(f=>manifest(f.output)),prior);
 await assert.rejects(compare(a.output,b.output,dest),/already exists/);
 await assert.rejects(compare(a.output,b.output,join(b.output,'nested')),/separate/);
 await assert.rejects(compare(a.output,a.output,join(a.root,'same')),/distinct runs/);
});

test('comparison retains corrected evidence from earlier attempts and rejects different originals',async t=>{
 const a=fixture(t),b=fixture(t,{states:[{value:1,keep:0}]});
 evidenceAdapter(a,'correct');
 assert.equal((await run(a.configPath,a.output)).status,'pass');
 assert.equal((await run(b.configPath,b.output)).status,'exhausted');
 const result=await compare(a.output,b.output,join(a.root,'paired'));
 assert.equal(result.probes.length,1);
 const [probe]=result.probes;
 assert.deepEqual(probe.origins.map(o=>[o.run,o.attempt,o.round,o.disposition]),[['left',0,1,'accepted'],['right',0,0,'accepted']]);
 assert.deepEqual(Object.values(probe.results).map(r=>r.status),['pass','pass','fail']);
 assert.equal(result.omissions[0].disposition,'invalid-probe');
 assert.equal(result.right.status,'exhausted');
 const c=fixture(t);
 writeFileSync(join(c.root,'original','revision.txt'),'different pinned content');
 await run(c.configPath,c.output);
 const dest=join(a.root,'mismatch');
 await assert.rejects(compare(a.output,c.output,dest),/differ in pinned reference/);
 assert.equal(existsSync(dest),false);
});
