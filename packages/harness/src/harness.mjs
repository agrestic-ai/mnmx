import {literalWarnings} from './operator.mjs';
import {abortRequested, reconstructionRoot, runControl} from './run-control.mjs';
import {channel} from 'node:diagnostics_channel';
import {readFileSync,writeFileSync,mkdirSync,existsSync,cpSync,readdirSync,realpathSync,renameSync} from 'node:fs';
import {resolve,dirname,join,relative,basename} from 'node:path';
import {fileURLToPath} from 'node:url';
import {randomUUID} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {hash,read,save,manifest,verify,seal,verifySeal,lock,nextExecution,completed,complete,assertPlainDirectory} from './storage.mjs';
import {argv,execute} from './process.mjs';
import {runAgent} from './agents.mjs';
export {critique, reviewProfile} from './critique.mjs';
export {projectLoop,projectLoops,projectLoopStatus} from './project-loop.mjs';
export {critiqueLoop} from './critique-loop.mjs';
export {watchProjectLoops} from './loop-progress.mjs';
import {delegationEvidence} from './delegation-evidence.mjs';
import {runWorkerLoop} from './delegation.mjs';
import {checkSettings,loadGoals,normalize,responseSchema,validateResponse,validateResults,measure} from './contracts.mjs';
import {compareReports} from './comparison.mjs';
import {withDiagnostics} from './diagnostics.mjs';
import {acceptedProbes,validateProposals,runCorpus,validationRounds,quarantinedFindings,probeSource} from './probes.mjs';
import {emptyScope,scopeHistory,scopeSummary,writeScopeExport} from './scope.mjs';
const sourceRoot=fileURLToPath(new URL('.',import.meta.url));
const engineRoot=dirname(fileURLToPath(import.meta.resolve('@mnmx/engine')));
const inside=(a,b)=>a===b||a.startsWith(b+'/');
const exists=p=>existsSync(p);
function statusWrite(root,value){const path=join(root,'status.json'),tmp=path+'.'+randomUUID();writeFileSync(tmp,JSON.stringify(value,null,2)+'\n');renameSync(tmp,path);}
function assertSources(root){
 const pin=read(join(root,'pins.json'));
 if(hash(readFileSync(join(root,'config.json')))!==pin.config)throw Error('Frozen config changed');
 if(hash(readFileSync(pin.configPath))!==pin.originalConfig)throw Error('Original config changed; start a new run');
 verify(pin.bundle.path,pin.bundle.files);verify(join(root,'requirements'),pin.bundle.files);
 verify(pin.checks.path,pin.checks.files);verify(join(root,'checks'),pin.checks.files);
 if(pin.reference){verify(pin.reference.path,pin.reference.files);verify(join(root,'reference'),pin.reference.files);}
 if(pin.source){verify(pin.source.path,pin.source.files);verify(join(root,'initial-source'),pin.source.files);}
 if(pin.scope){if(hash(readFileSync(join(root,'scope-input.json')))!==pin.scope.sha256)throw Error('Frozen scope ledger changed');if(pin.scope.path&&hash(readFileSync(pin.scope.path))!==pin.scope.sha256)throw Error('Imported scope ledger changed');}
 if(JSON.stringify(manifest(sourceRoot))!==JSON.stringify(pin.harness))throw Error('Frozen files changed: '+sourceRoot+'. This run was made with another version of @mnmx/harness, and report and resume need that version.');
 verify(engineRoot,pin.engine);
 // Only harness-owned execution directories are seals, never files in candidate projects.
 for(const name of readdirSync(join(root,'attempts')))for(const phase of readdirSync(join(root,'attempts',name)).filter(x=>['plan','build','freeze','visible','regressions','review','validation','evidence','corpus','heldout'].includes(x)||/^evidence-(?:review|validation)-[1-9]\d*$/.test(x))){const path=join(root,'attempts',name,phase);if(!exists(path))continue;for(const execution of readdirSync(path).filter(x=>/^execution-\d+$/.test(x))){const dir=join(path,execution);if(exists(join(dir,'seal.json')))verifySeal(dir);}if(exists(join(path,'complete.json')))completed(path);}
 for(const name of readdirSync(join(root,'attempts'))){const dir=join(root,'attempts',name);if(!exists(join(dir,'result.json')))continue;const expected=attemptRecord(dir,Number(name));if(JSON.stringify(read(join(dir,'result.json')))!==JSON.stringify(expected))throw Error('Attempt result changed: '+dir);if(JSON.stringify(read(join(dir,'visible.json')))!==JSON.stringify(completed(join(dir,'visible')).result))throw Error('Visible feedback changed: '+dir);}
}
function attemptRecord(dir,n){
 const evidence=completed(join(dir,'evidence'));
 const frozen=completed(join(dir,'freeze')),visible=completed(join(dir,'visible')),reviewed=completed(join(dir,evidence?.result.reviewStage??'review'));
 if(!frozen||!visible||!reviewed)throw Error('Attempt references incomplete stages');
 const response=read(reviewed.result.responsePath),request=read(join(reviewed.dir,'request.json'));
 const dispositions=evidence?.result.reviewStage && evidence.result.reviewStage!=='review'
  ? read(completed(join(dir,'review')).result.responsePath).dispositions : response.dispositions;
 const record={...(dispositions ? {dispositions} : {}),attempt:n,candidate:frozen.result.candidate,artifact:frozen.result.identity,visiblePath:join(dir,'visible.json'),reviewPath:reviewed.result.responsePath,mechanicalVerdict:visible.result.passed?'pass':'fail',reviewVerdict:response.verdict,passed:visible.result.passed&&response.verdict==='pass'};
 if(request.probes){
  const validation=evidence??completed(join(dir,'validation')),regressions=completed(join(dir,'regressions'));
  if(!validation||!regressions)throw Error('Attempt references incomplete probe stages');
  const effective=validation.result.complete&&validation.result.accepted.length===0&&regressions.result.passed;
  Object.assign(record,{rawReviewVerdict:response.verdict,reviewVerdict:effective?'pass':'fail',passed:visible.result.passed&&effective,validationComplete:validation.result.complete,acceptedProbeIds:validation.result.accepted.map(p=>p.id),quarantined:validation.result.quarantined,persistentResults:regressions.result.results,...(evidence?{evidenceRounds:validation.result.rounds,evidenceRetries:validation.result.rounds.length-1}: {})});
 }
 return record;
}

async function stage(root,path,operation){
 if(abortRequested())throw Error('Run aborted');
 assertSources(root);
 const old=completed(path);if(old)return old;
 // Recover the exact crash window between sealing successful evidence and publishing its pointer.
 if(exists(path))for(const name of readdirSync(path).filter(x=>/^execution-\d+$/.test(x)).sort()){
  const dir=join(path,name);if(exists(join(dir,'seal.json'))&&exists(join(dir,'result.json'))){verifySeal(dir);const result=read(join(dir,'result.json'));save(join(path,'complete.json'),{execution:name,sealHash:hash(readFileSync(join(dir,'seal.json'))),result});return {dir,result};}
 }
 const dir=nextExecution(path);
 statusWrite(root,{status:'running',pid:process.pid,token:read(join(root,'.lock','owner.json')).token,stage:basename(path),execution:dir});
 channel('mnmx.cli.progress').publish({stage: basename(path), attempt: Number(basename(dirname(path))), run: root});
 try{
  const result=await operation(dir);assertSources(root);save(join(dir,'result.json'),result);return complete(path,dir,result);
 }catch(e){
  if(!exists(join(dir,'error.json')))save(join(dir,'error.json'),{error:e.message,time:new Date().toISOString()});
  if(!exists(join(dir,'seal.json')))seal(dir);throw e;
 }
}
const failureClassInstructions='Identify the underlying failure class behind each supplied failure before editing. From the unchanged acceptance entries, audit related public operations, input boundaries, and state-after-failure behavior that could share the cause. Cite the goal ID and entry ID for each related behavior; do not infer new requirements or broaden scope based on quarantined claims. Fix the cause rather than special-casing the reported example. Recheck all previously passing retained checks and run your own meaningful sibling-case checks derived only from the fixed goals. Write REPAIR-REPORT.md in the artifact with the failure class, cited scope, related behavior audited, changes, executed check commands and results, and unresolved limitations. Distinguish executed evidence from assumptions. This report is diagnostic evidence, not an additional acceptance requirement.';
function withRepairChecks(root,config,visible,feedback){
 if(!config.repairChecks?.length)return feedback;
 const retained=[...(feedback.retainedChecks??[])];
 for(const p of config.repairChecks){const source=readFileSync(join(root,'checks',p.file),'utf8');if(hash(source)!==p.sha256)throw Error('Repair check source changed');const observed=visible.results.find(r=>r.id===p.id);if(!observed)throw Error('Repair check lacks visible result');const existing=retained.find(r=>r.id===p.id);if(existing){if(existing.goalId!==p.goalId||existing.entryId!==p.entryId||hash(existing.source)!==p.sha256)throw Error('Conflicting repair check ID');Object.assign(existing,{sha256:p.sha256,status:observed.status,failing:existing.failing||observed.status!=='pass',origin:'visible-and-reviewer'});continue;}retained.push({id:p.id,goalId:p.goalId,entryId:p.entryId,source,sha256:p.sha256,status:observed.status,failing:observed.status!=='pass',origin:'visible-repair-check'});}
 return {...feedback,retainedChecks:retained};
}
function feedbackFor(root,n){
 if(!n)return null;
 const prev=read(join(root,'attempts',String(n-1),'result.json'));
 const visible=read(prev.visiblePath),review=read(prev.reviewPath);
 const config=read(join(root,'config.json'));
 const cases=config.checks.visible.flatMap(s=>read(join(root,'checks',s.cases)));
 const failed=cases.filter(c=>visible.results.find(r=>r.id===c.id)?.status!=='pass').map(c=>({...c,observed:visible.results.find(r=>r.id===c.id)}));
 if(config.reviewerProbes){
  const probes=acceptedProbes(root,n),failedIds=new Set([...(prev.persistentResults??[]).filter(r=>r.status!=='pass').map(r=>r.id),...(prev.acceptedProbeIds??[])]);
  return withRepairChecks(root,config,visible,{attempt:n-1,failed,reviewFindings:probes.filter(p=>failedIds.has(p.id)).map(p=>p.finding),reviewSummary:'Only explicitly scoped, reproduced findings are supplied. Preserve all retained checks.',persistentResults:prev.persistentResults,retainedChecks:probes.map(p=>({id:p.id,goalId:p.goalId,entryId:p.entryId,source:readFileSync(p.sourcePath,'utf8'),failing:failedIds.has(p.id)})),instructions:'Repair the unchanged requirements and failing retained probes. Recheck all earlier passing probes. Quarantined findings are not repair requests.'});
 }
 return withRepairChecks(root,config,visible,{attempt:n-1,failed,dispositions:review.dispositions,reviewFindings:review.findings,reviewSummary:review.summary,instructions:'Repair the unchanged requirements. Recheck previous passing behavior. Held-out results are unavailable.'});
}
function materializeRepairChecks(request,workspace){
 const checks=request.feedback?.retainedChecks;if(request.kind!=='repair'||!checks?.length)return null;
 const directory=join(workspace,'repair-checks');mkdirSync(directory);const records=[];
 request.feedback.retainedChecks=checks.map((check,index)=>{
  if(typeof check.source!=='string')throw Error('Repair check source must be text');const sha256=hash(check.source);if(check.sha256&&check.sha256!==sha256)throw Error('Repair check source hash mismatch');
  const file=String(index).padStart(4,'0')+'-'+sha256.slice(0,16)+'.mjs',path=join(directory,file);writeFileSync(path,check.source,{flag:'wx'});const command=[process.execPath,path,request.workspace],status=check.status??(check.failing?'fail':'pass');records.push({id:check.id,goalId:check.goalId,entryId:check.entryId,file,sha256,status,failing:check.failing,command});
  return {...check,sha256,path,command};
 });
 const path=join(directory,'manifest.json');save(path,{version:1,checks:records});const identity=manifest(directory);request.repairCheckManifest={path,sha256:hash(readFileSync(path)),files:identity};
 request.feedback.instructions+=' Executable repair checks are materialized outside the editable artifact but inside this execution workspace. Read '+path+' and execute every checks[].command array; this manifest is also referenced by repairCheckManifest. Run all checks, including earlier passing checks, and record actual command results or execution failures honestly. Do not modify the check files or manifest. Self-check results do not replace independent acceptance checks.';
 return {directory,identity};
}
async function dispatch(root,c,n,kind,priorCandidate,{reviewRound=0,evidenceFeedback=null,plan}={}){
 const path=join(root,'attempts',String(n),kind==='review'&&reviewRound?'evidence-review-'+reviewRound:kind);
 return stage(root,path,async dir=>{
  const workspace=join(dir,'workspace');mkdirSync(workspace);const bundle=join(workspace,'requirements');cpSync(join(root,'requirements'),bundle,{recursive:true});const artifact=join(workspace,'artifact');
  if(priorCandidate)cpSync(priorCandidate,artifact,{recursive:true});else mkdirSync(artifact);
  const builder=c.agents.builder;
  const delegated=kind==='build'&&builder.subagents===true;
  const kindRole=kind==='plan'||delegated?'orchestrator':kind==='review'?'reviewer':'builder';
  const adapter=c.agents[kindRole];
  const responsePath=join(dir,'response.json');
  const request={version:1,kind:kind==='build'&&n?'repair':kind,attempt:n,workspace:artifact,bundle,responsePath};
  if(kind==='review'){
   request.candidate=artifact;
   request.results=read(join(root,'attempts',String(n),'visible.json')).results;
   if (!reviewRound && (c.reviewDispositions ?? adapter.type !== 'command')) {
    request.failedCaseIds=request.results.filter(row=>row.status==='fail').map(row=>row.id);
   }
  }else if(n){
   request.feedback=feedbackFor(root,n);
  }
  if(plan)request.plan=plan;
  if(kind==='build'){
   request.subagents=delegated;
   if(delegated){
    request.implementor={type:builder.type,model:builder.model??null};
    if(builder.subagentPrompt)request.subagentPrompt=builder.subagentPrompt;
   }
  }
  if(kind==='review'&&c.reviewerProbes){request.probes=join(workspace,'probes');mkdirSync(join(request.probes,'comparison'),{recursive:true});request.reference=join(root,'reference');request.persistentResults=completed(join(root,'attempts',String(n),'regressions')).result.results;if(c.reviewerProbes.evidenceRetries!==undefined){request.evidenceRound=reviewRound;request.evidenceFeedback=evidenceFeedback;request.priorQuarantines=quarantinedFindings(root,n+1);request.priorAcceptedProbes=acceptedProbes(root,n+1).map(p=>({id:p.id,goalId:p.goalId,entryId:p.entryId,finding:p.finding}));}}
  if(kind==='review'&&c.scopeLedger){request.scopeLedger=scopeHistory(root);request.scopeInstructions='Reuse existing expectationId and expectation text for the same obligation, including rewritten probes. New IDs need a distinctness rationale; do not evade history by paraphrasing. Conflicting scope stays quarantined until a separately reviewed input revision. reconsiderationReason proposes reconsideration but does not authorize it. Probe-assumption and original-failed records do not exclude the obligation. Use scope.basis requirement for contract interpretation, probe-assumption for a flawed diagnostic, or original-defect for a claimed baseline defect; the latter two do not redefine scope. Uncertain mapping must be classified ambiguous. History is evaluator-only, not additional requirements.';}
  if(kind==='build'&&n){request.repairStrategy=c.repairStrategy??'targeted';request.repairNetworkAccess=c.repairNetworkAccess??false;if(request.repairStrategy==='failure-class')request.feedback.instructions+=' '+failureClassInstructions;}
  const repairCheckFiles=materializeRepairChecks(request,workspace);
  request.requestHash=hash(JSON.stringify(request));save(join(dir,'request.json'),request);
  const schema=responseSchema(request.kind,{failedCaseIds:request.failedCaseIds,probes:!!request.probes,scope:!!request.scopeLedger,requestHash:request.requestHash,...(kind==='review'?{goals:loadGoals(bundle).specs}:{})});save(join(dir,'response-schema.json'),schema);
  let task;
  if(kind==='plan'){
   task='Create a high-level implementation plan for the builder. Return ordered, actionable steps covering the fixed acceptance entries and how to verify them. For a repair, use the supplied feedback and current artifact. Leave the artifact unchanged.';
  }else if(kind==='review'){
   task='Review the candidate against the fixed acceptance entries; execute independent checks when useful. Every finding must select one correlated goalId, entryId and FULL canonical acceptance quote from the response schema, then explain its scope. Copy requirementQuote from that schema, not from README prose or an inferred requirement. A different valid implementation is acceptable. Do not change the candidate. A pass has no findings; a fail needs at least one actionable finding.';
  }else if(delegated){
   task='Manage the implementation loop using the supplied plan, fixed requirements and any repair feedback. Delegate the actual artifact edits to one or more implementor workers. Give each worker a concrete task, workspace and bundle paths, and the same input and write boundaries. Follow any subagentPrompt within those roles. Wait for the workers, inspect their changes, and assign follow-ups until verified. Return a concise summary of the completed work.';
  }else{
   task='Implement only the artifact directory using the fixed requirements.'+(plan?' Use the supplied plan as guidance. The requirements govern acceptance.':'')+(n?' Address the supplied repair feedback.':'')+' Include a concise implementation summary.';
   task+=' Complete the work yourself without delegating to subagents.';
  }
  if(request.failedCaseIds?.length)task+=' Give one disposition for every failed visible case. Explain whether the candidate complies with the mapped requirement and why. For noncompliance, include a finding on that acceptance entry.';
  const boundaries=`Read every file in the requirements bundle, including exclusions. Do not install, import, proxy, or wrap the original target implementation as a substitute for rebuilding it. General-purpose dependencies are allowed. ${request.probes?'You may execute the supplied public reference launcher but must not inspect its implementation source. Do not inspect other runs or held-out checks.':'Do not inspect files outside this workspace, other runs, the original project, or held-out checks.'} Do not change requirements.`;
  const prompt=`You are the independent ${kindRole} in an mnmx reconstruction run. This is a fresh session. ${task} ${boundaries} Return only JSON matching the supplied schema; include requestHash verbatim.\n\nRequest:\n${JSON.stringify(request,null,2)}\n`;
  const probePrompt=request.probes?`${evidenceFeedback?'\nThis is reviewer-evidence correction on an UNCHANGED artifact. Correct only the blocking findings/probes in evidenceFeedback, or explicitly withdraw/reclassify them with reasons. Do not broaden the review or repropose prior accepted/quarantined findings. This does not spend a builder repair.\n':''}\nFor new findings, write a self-contained Node .mjs executable in ${request.probes}. Invoke it as node FILE TARGET_DIRECTORY; emit only JSON {status:'pass'|'fail'|'infrastructure',detail:string}. Use the public artifact interface, scratch state outside TARGET_DIRECTORY, and do not import implementation source or tests. When checking an exact observable, derive and record the expected value from the public reference before evaluating the candidate. Use candidate output as the observation. The same executable must pass repeatedly against ${request.reference} and fail against the candidate. Classify each finding explicit, ambiguous, or out-of-scope; probe is its relative .mjs filename or null. Ambiguous findings are quarantined, not repair instructions. Do not mutate candidate, requirements, or the reference. Existing validated probes run automatically; do not repropose duplicates. ${evidenceFeedback?'':'Also save at least one self-contained probe for an acceptance behavior you checked in probes/comparison/ under the workspace, even on a passing review. Use the same executable and output contract. These coverage probes are replayed after runs and do not gate repairs.'}\n`:'';
  const requestHash=hash(readFileSync(join(dir,'request.json'))),before=manifest(bundle),candidateBefore=kind==='build'?null:manifest(artifact);
  let sessions;
  const native=adapter.type===builder.type&&adapter.type!=='command'&&adapter.executable===builder.executable&&!!builder.model;
  try{
   const execution={cwd:workspace,dir,timeoutMs:c.agentTimeoutMs};
   if(delegated&&!native){
    writeFileSync(join(dir,'prompt.txt'),prompt,{flag:'wx'});
    sessions=await runWorkerLoop(adapter,builder,request,boundaries,execution);
   }else{
    sessions=await runAgent(adapter,request,schema,prompt+probePrompt,execution);
   }
  }finally{assertSources(root);verify(bundle,before);if(repairCheckFiles)verify(repairCheckFiles.directory,repairCheckFiles.identity);if(candidateBefore)verify(artifact,candidateBefore);if(hash(readFileSync(join(dir,'request.json')))!==requestHash)throw Error('Agent request changed');}
  const response=read(responsePath);validateResponse(request,response,loadGoals(bundle).specs);
  // Actual provider events are evidence; a model name in a response is not identity proof.
  if(kind==='build')save(join(dir,'delegation.json'),await delegationEvidence({dir,adapter,builder,delegated,native,sessions}));
  save(join(dir,'provenance.json'),{adapter:adapter.type,requestedModel:adapter.model??null,role:kindRole,...(delegated?{implementor:request.implementor}:{}),providerSessions:sessions,...(request.kind==='repair'?{repairStrategy:request.repairStrategy,repairNetworkAccess:request.repairNetworkAccess,visibleRepairCheckIds:(c.repairChecks??[]).map(p=>p.id),...(request.repairCheckManifest?{repairCheckManifest:request.repairCheckManifest}:{})}:{}),isolation:adapter.type==='codex'?'trusted local commands; instruction-only read isolation; codex sandbox controls writes':'trusted local execution; instruction-only filesystem isolation'});
  return {responsePath,artifact,kind:request.kind,requestHash:request.requestHash};
 });
}
function evidenceSummary(dir){
 const rounds=validationRounds(dir),accepted=[],seen=new Set(),quarantined=[];
 for(const r of rounds){for(const p of r.result.accepted)if(!seen.has(p.id)){seen.add(p.id);accepted.push(p);}quarantined.push(...r.result.quarantined.map(q=>({...q,round:r.round})));}
 const last=rounds.at(-1);
 return {accepted,quarantined,complete:!!last?.result.complete,reviewStage:last?.round?'evidence-review-'+last.round:'review',rounds:rounds.map(r=>({round:r.round,validationStage:r.name,complete:r.result.complete,acceptedProbeIds:r.result.accepted.map(p=>p.id),quarantineCount:r.result.quarantined.length}))};
}
function correctionFeedback(dir){
 const last=validationRounds(dir).at(-1);if(!last)return null;
 const review=completed(join(dir,last.round?'evidence-review-'+last.round:'review')),request=read(join(review.dir,'request.json'));
 return {round:last.round,blocking:last.result.quarantined.filter(q=>q.blocksAcceptance).map(q=>{let source=null;try{source=probeSource(request.probes,q.finding.probe).toString('utf8');}catch{}return {finding:q.finding,reason:q.reason,detail:q.detail,source};}),instructions:'Correct only reviewer evidence for these findings. Candidate and goals are unchanged. Withdraw unsupported claims explicitly; do not change artifact code or expand the review.'};
}
async function reviewEvidence(root,c,n,candidate){
 const dir=join(root,'attempts',String(n));if(completed(join(dir,'evidence')))return;
 const existing=validationRounds(dir),last=existing.at(-1);
 if(last?.result.complete){await stage(root,join(dir,'evidence'),async()=>evidenceSummary(dir));return;}
 const start=last?last.round+1:0;
 for(let round=start;round<=start+c.reviewerProbes.evidenceRetries;round++){
  const reviewed=await dispatch(root,c,n,'review',candidate,{reviewRound:round,evidenceFeedback:round?correctionFeedback(dir):null});
  const validation=await stage(root,join(dir,round?'evidence-validation-'+round:'validation'),d=>validateProposals(root,c,n,reviewed,d));
  if(validation.result.complete){await stage(root,join(dir,'evidence'),async()=>evidenceSummary(dir));return;}
 }
 const error=Error('Reviewer evidence remains incomplete for attempt '+n+'; builder repair budget unchanged. Resume to grant another bounded evidence-correction batch.');error.code='EVIDENCE_INCOMPLETE';throw error;
}
async function freeze(root,n,source,c){
 const p=join(root,'attempts',String(n),'freeze');
 return stage(root,p,async dir=>{
  const before=manifest(source);const candidate=join(dir,'candidate');cpSync(source,candidate,{recursive:true});verify(source,before);verify(candidate,before);
  const archive=join(dir,'candidate.tar.gz');execFileSync('tar',['-czf',archive,'-C',candidate,'.'],{timeout:c.checkTimeoutMs});
  const identity={files:before,archiveSha256:hash(readFileSync(archive))};save(join(dir,'artifact.json'),identity);return {candidate,identity};
 });
}
async function checks(root,c,n,split,frozen){
 const path=join(root,'attempts',String(n),split);
 return stage(root,path,async dir=>{
  const results=[],cases=[];
  for(const suite of c.checks[split]){
   const probe=join(dir,suite.id);mkdirSync(probe);const candidate=join(probe,'candidate');cpSync(frozen.result.candidate,candidate,{recursive:true});const registered=read(join(root,'checks',suite.cases));
   const command=argv(suite.command,{candidate,checks:join(root,'checks'),node:process.execPath});
   let output;try{output=await execute(command,{cwd:probe,dir:probe,timeoutMs:c.checkTimeoutMs});}finally{assertSources(root);verify(candidate,frozen.result.identity.files);}
   const rows=JSON.parse(output);validateResults(registered,rows);
   save(join(probe,'results.json'),rows);
   if(rows.some(r=>r.status==='infrastructure'))throw Error('Check infrastructure failure: '+suite.id);
   results.push(...rows);cases.push(...registered);
  }
  const evidenceIdentity={artifact:frozen.result.identity,requirements:read(join(root,'pins.json')).bundle.files,checks:read(join(root,'pins.json')).checks.files,resultsHash:hash(JSON.stringify(results)),split};
  const measurement=await measure(join(root,'requirements'),cases,results,evidenceIdentity);save(join(dir,'measurement.json'),measurement);
  return {results,measurement,passed:measurement.verdict==='pass'&&results.every(r=>r.status==='pass')};
 });
}
function movement(previous,current){return {repaired:current.filter(r=>previous.find(p=>p.id===r.id)?.status!=='pass'&&r.status==='pass').map(r=>r.id),regressed:current.filter(r=>previous.find(p=>p.id===r.id)?.status==='pass'&&r.status!=='pass').map(r=>r.id)};}
export function report(output){
 const root=reconstructionRoot(output);assertSources(root);const c=read(join(root,'config.json'));const attempts=[];
 for(const name of readdirSync(join(root,'attempts')).filter(x=>/^\d+$/.test(x)).sort((a,b)=>Number(a)-Number(b))){const dir=join(root,'attempts',name);if(!exists(join(dir,'result.json')))continue;const record=read(join(dir,'result.json'));const visible=read(record.visiblePath).results;const heldoutStage=completed(join(dir,'heldout'));const corpus=completed(join(dir,'corpus'));const build=completed(join(dir,'build'));const delegationFile=build&&join(build.dir,'delegation.json');attempts.push({...record,unadjudicatedVisible:visible.filter(row=>row.status==='fail'&&!record.dispositions?.some(d=>d.caseId===row.id)).map(row=>row.id),delegation:delegationFile&&exists(delegationFile)?read(delegationFile):null,visible,heldout:heldoutStage?.result.results??null,heldoutPassed:heldoutStage?.result.passed??null,...(c.reviewerProbes?{corpus:corpus?.result.results??null,corpusPassed:corpus?.result.passed??null}:{})});}
 const transitions=attempts.slice(1).map((a,i)=>({from:attempts[i].attempt,to:a.attempt,artifactUnchanged:JSON.stringify(attempts[i].artifact.files)===JSON.stringify(a.artifact.files),visible:movement(attempts[i].visible,a.visible),heldout:a.heldout&&attempts[i].heldout?movement(attempts[i].heldout,a.heldout):null,...(c.reviewerProbes?{probes:a.corpus&&attempts[i].corpus?movement(attempts[i].corpus,a.corpus):null}:{})}));
 const last=attempts.at(-1);const terminal=last&&(last.passed||last.attempt===c.maxRepairs);const heldoutComplete=!c.checks.heldout.length||attempts.every(a=>a.heldout!==null);
 const corpusComplete=!c.reviewerProbes||attempts.every(a=>a.corpus!==null);
 const pendingEvidence=c.reviewerProbes?readdirSync(join(root,'attempts')).filter(x=>/^\d+$/.test(x)&&!exists(join(root,'attempts',x,'result.json'))).flatMap(x=>{const summary=evidenceSummary(join(root,'attempts',x));return summary.rounds.length?[{attempt:Number(x),...summary}]:[]}):[];
 const status=pendingEvidence.some(x=>!x.complete)?'evidence-incomplete':terminal&&heldoutComplete&&corpusComplete?(last.passed&&(!c.checks.heldout.length||last.heldoutPassed)&&(!c.reviewerProbes||last.corpusPassed)?'pass':'exhausted'):'incomplete';
 return withDiagnostics(root,{schemaVersion:1,output:root,status,goalsFixed:true,repairStrategy:c.repairStrategy??'targeted',repairNetworkAccess:c.repairNetworkAccess??false,visibleRepairCheckIds:(c.repairChecks??[]).map(p=>p.id),liveAccepted:!!last?.passed,heldoutComplete,totalAttempts:attempts.length,liveRepairSuccess:!!attempts.length&&!attempts[0].passed&&!!last.passed,repairSuccess:status==='pass'&&!!attempts.length&&!attempts[0].passed,transitions,attempts,...(c.scopeLedger?{scope:scopeSummary(scopeHistory(root))}:{}),...(c.reviewerProbes?{acceptancePolicy:'visible + heldout + validated persistent probes; ambiguous findings quarantined',acceptedProbes:acceptedProbes(root).map(({sourcePath,...p})=>({...p,sourcePath})),quarantineCount:attempts.reduce((sum,a)=>sum+a.quarantined.length,0)+pendingEvidence.reduce((sum,a)=>sum+a.quarantined.length,0),pendingEvidence,evidenceRetries:attempts.reduce((sum,a)=>sum+(a.evidenceRetries??0),0)+pendingEvidence.reduce((sum,a)=>sum+Math.max(0,a.rounds.length-1),0),qualification:attempts.some(a=>a.quarantined.length)?'Acceptance excludes quarantined findings; inspect quarantine before claiming complete scope.':null,corpusComplete}: {})});
}
export async function resume(output){
 const root=reconstructionRoot(output);const unlock=lock(root);
 try{
  // Refusing a resume before a new execution starts must preserve the prior status.
  assertSources(root);const c=read(join(root,'config.json'));
  const {token}=read(join(root,'.lock','owner.json'));
  statusWrite(root,{status:'running',pid:process.pid,token});
  return await runControl.run(join(root,'.abort-'+token),resumeExecution,root,c);
 }finally{unlock();}
}
async function resumeExecution(root,c){
 try{
  for(let n=0;n<=c.maxRepairs;n++){
   const dir=join(root,'attempts',String(n));mkdirSync(dir,{recursive:true});
   let frozen;
   if(exists(join(dir,'result.json'))){frozen=completed(join(dir,'freeze'));if(!frozen)throw Error('Attempt lacks frozen candidate');}
   else{
    let source;
    if(n===0&&c.source)source=join(root,'initial-source');
    else{
     const previous=n?completed(join(root,'attempts',String(n-1),'freeze')).result.candidate:null;
     let plan;
     if(c.agents.orchestrator){
      const planned=await dispatch(root,c,n,'plan',previous);
      plan=read(planned.result.responsePath).plan;
     }
     source=(await dispatch(root,c,n,'build',previous,{plan})).result.artifact;
    }
    frozen=await freeze(root,n,source,c);
    const visible=await checks(root,c,n,'visible',frozen);
    const vp=join(dir,'visible.json');if(!exists(vp))save(vp,visible.result);
    if(c.reviewerProbes)await stage(root,join(dir,'regressions'),d=>runCorpus(root,c,acceptedProbes(root,n),frozen.result.candidate,d));
    if(c.reviewerProbes&&c.reviewerProbes.evidenceRetries!==undefined)await reviewEvidence(root,c,n,frozen.result.candidate);
    else{const reviewed=await dispatch(root,c,n,'review',frozen.result.candidate);if(c.reviewerProbes)await stage(root,join(dir,'validation'),d=>validateProposals(root,c,n,reviewed,d));}
    const result=attemptRecord(dir,n);
    save(join(dir,'result.json'),result);
   }
   const result=read(join(dir,'result.json'));
   if(result.passed||n===c.maxRepairs)break;
  }
  // Freeze the admitted corpus after the live sequence, then replay it across
  // every candidate for like-for-like regression measurement. It never coaches
  // earlier versions retroactively.
  if(c.reviewerProbes){const probes=acceptedProbes(root);for(const name of readdirSync(join(root,'attempts')).filter(x=>/^\d+$/.test(x)).sort((a,b)=>Number(a)-Number(b))){const dir=join(root,'attempts',name);if(exists(join(dir,'result.json')))await stage(root,join(dir,'corpus'),d=>runCorpus(root,c,probes,completed(join(dir,'freeze')).result.candidate,d));}}
  // Held-out checks never enter a request or feedback; run only after all live stages terminate.
  if(c.checks.heldout.length)for(const name of readdirSync(join(root,'attempts')).filter(x=>/^\d+$/.test(x)).sort((a,b)=>Number(a)-Number(b))){const n=Number(name);if(exists(join(root,'attempts',name,'result.json')))await checks(root,c,n,'heldout',completed(join(root,'attempts',name,'freeze')));}
  assertSources(root);const result=report(root);statusWrite(root,result);return result;
 }catch(error){
  const retry='mnmx-harness resume '+ "'"+root.replaceAll("'", "'\\''")+"'";
  statusWrite(root,{status:error.code==='EVIDENCE_INCOMPLETE'?'evidence-incomplete':'interrupted',
   error:error.message,...(error.code?{code:error.code}:{}),resume:retry});
  if(error.message.startsWith('Process failed:')||error.message==='Run aborted')error.message+='\nRetry the interrupted stage with npx --no-install '+retry;
  throw error;
 }
}
export async function run(configPath,output){
 configPath=realpathSync(resolve(configPath));const c=normalize(checkSettings(read(configPath),configPath,true),dirname(configPath));let root=resolve(output);let ancestor=root;while(!exists(ancestor))ancestor=dirname(ancestor);root=resolve(realpathSync(ancestor),relative(ancestor,root));
 if(exists(root))throw Error('Output exists. Choose a new directory or use mnmx-harness resume RUN_DIRECTORY to continue a previous reconstruction.');
 for(const input of [c.bundle,c.checks.root,c.source,c.reviewerProbes?.original].filter(Boolean)){assertPlainDirectory(input);if(inside(root,input)||inside(input,root))throw Error('Run output must be separate from inputs');}
 const warnings=literalWarnings(c);
 if(warnings.length)process.stderr.write('Unanchored quoted expectations in '+warnings.length+' case entries. See preflight.json in the run directory.\n');
 mkdirSync(dirname(root),{recursive:true});const initializing=join(dirname(root),'.mnmx-initializing-'+randomUUID());mkdirSync(initializing);save(join(initializing,'preflight.json'),{unanchoredQuotes:warnings});save(join(initializing,'config.json'),c);cpSync(c.bundle,join(initializing,'requirements'),{recursive:true});cpSync(c.checks.root,join(initializing,'checks'),{recursive:true});if(c.source)cpSync(c.source,join(initializing,'initial-source'),{recursive:true});if(c.reviewerProbes)cpSync(c.reviewerProbes.original,join(initializing,'reference'),{recursive:true});mkdirSync(join(initializing,'attempts'));
 let scopePin;if(c.scopeLedger){const path=c.scopeLedger===true?null:c.scopeLedger.file;if(path)cpSync(path,join(initializing,'scope-input.json'));else save(join(initializing,'scope-input.json'),emptyScope(c.bundle));scopePin={path,sha256:hash(readFileSync(join(initializing,'scope-input.json')))};}
 save(join(initializing,'pins.json'),{...(scopePin?{scope:scopePin}:{}),configPath,originalConfig:hash(readFileSync(configPath)),config:hash(readFileSync(join(initializing,'config.json'))),bundle:{path:c.bundle,files:manifest(c.bundle)},checks:{path:c.checks.root,files:manifest(c.checks.root)},source:c.source?{path:c.source,files:manifest(c.source)}:null,...(c.reviewerProbes?{reference:{path:c.reviewerProbes.original,files:manifest(c.reviewerProbes.original)}}:{}),harness:manifest(sourceRoot),engine:manifest(engineRoot)});
 if(exists(root))throw Error('Output appeared during initialization; initialization evidence retained at '+initializing);renameSync(initializing,root);
 return resume(root);
}

export function exportScope(output,file){const root=realpathSync(resolve(output));if(exists(join(root,'.lock')))throw Error('Cannot export scope from a locked run');assertSources(root);if(!read(join(root,'config.json')).scopeLedger)throw Error('Run does not enable scopeLedger');return writeScopeExport(root,file);}

export function compare(left,right,output){return compareReports(left,right,output,report);}

export {supervisedCommand} from './supervised.mjs';

export {recheckCommand} from './recheck.mjs';
export {jobsCommand} from './jobs.mjs';
export {planOpportunities, reserveOpportunity, settleOpportunity, reviewPredictions, pursueOpportunity} from "./opportunities.mjs";
export {directionProfile, directionBrief, reviewDirection, checkDirection, premiseSchema, premiseDecision, directionTrialPackets, scoreDirectionTrial, directionAllocation} from './direction.mjs';
export {productExperience, productFinding, reviewEffort, planReviews} from './product-review.mjs';
export {reviewRetries} from './recovery.mjs';
