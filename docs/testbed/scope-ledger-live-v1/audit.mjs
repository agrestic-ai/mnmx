// Read-only evidence audit. No model dispatch, evaluation, export or mutation of runs.
import {readFileSync,writeFileSync,existsSync,readdirSync} from 'node:fs';
import {join,dirname,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {applyScope,historyExpectations} from './adapters/scope-policy.mjs';
const root=fileURLToPath(new URL('.',import.meta.url));
const runtime='/tmp/agrestic-scope-runtime-051-20261117/consumer/node_modules/@agrestic/harness/src/';
const {report}=await import(pathToFileURL(runtime+'harness.mjs'));
const {validateScope,scopeHistory,scopeMapping}=await import(pathToFileURL(runtime+'scope.mjs'));
const {manifest,hash,read,verify,completed}=await import(pathToFileURL(runtime+'storage.mjs'));
const same=(a,b,label)=>assert.deepEqual(a,b,label), must=(x,label)=>assert.ok(x,label);
const evidence=new Map();
function load(p){evidence.set(p,hash(readFileSync(p)));return read(p);}
function files(dir){return readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?files(join(dir,e.name)):e.isFile()?[join(dir,e.name)]:[]);}
function prefix(whole,part,label){same(whole.slice(0,part.length),part,label);}
function sessions(p){return readFileSync(p,'utf8').split('\n').flatMap(line=>{try{const e=JSON.parse(line);return e.type==='thread.started'?[e.thread_id]:[];}catch{return [];}});}
const output=resolve(process.argv[2]??join(root,'audit.json'));
must(!existsSync(output),'Audit output already exists');
same(load(join(runtime,'../package.json')).version,'0.5.1','Installed runtime version');
const runtimeFiles=manifest(runtime),runs=[],providers=[],reviews=[],diagnostics=[];
// Require all four terminal before expensive verification or output creation.
for(const round of ['round-1','round-2'])for(const name of ['kanboard','mermaid']){
 const run=join(root,round,'runs',name);must(existsSync(join(run,'status.json')),`Missing run: ${run}`);
 must(['pass','exhausted'].includes(load(join(run,'status.json')).status),`Nonterminal run: ${run}`);
 must(!existsSync(join(run,'.lock')),`Run still locked: ${run}`);
}
for(const round of ['round-1','round-2'])for(const name of ['kanboard','mermaid']){
 const run=join(root,round,'runs',name),project=join(root,round,'projects',name),bundle=join(run,'requirements');
 const frozen=load(join(project,'input-manifest.json'));
 must(frozen.freshBuild,'Source-import run is not a fresh build');
 for(const tree of frozen.trees){const actual=manifest(tree.path),expected={...tree.files};for(const excluded of tree.exclude??[]){delete actual[excluded];delete expected[excluded];}same(actual,expected,'Frozen tree: '+tree.path);}
 same(manifest(bundle),frozen.goals,'Run goals');same(manifest(frozen.goalsUnchangedFrom),frozen.goals,'Historical goals');
 const config=load(join(project,'config.json'));must(!config.source,'Unexpected initial source');same(config.maxRepairs,2,'Repair budget');
 const result=report(run);must(['pass','exhausted'].includes(result.status)&&result.heldoutComplete&&result.corpusComplete,'Incomplete verified report');
 const input=load(join(run,'scope-input.json')),ledger=scopeHistory(run);validateScope(input,bundle);validateScope(ledger,bundle);
 must(!ledger.decisions.some(d=>d.provenance.kind==='reviewed-revision'),'Unexpected reviewed revision');prefix(ledger.decisions,input.decisions,'Imported decisions changed');
 if(round==='round-1')same(input.decisions,[],'Round one must start empty');
 else{
  const carried=join(project,'scope-ledger.json'),prior=scopeHistory(join(root,'round-1/runs',name));
  same(readFileSync(carried),readFileSync(join(run,'scope-input.json')),'Imported bytes differ');same(load(carried),prior,'Export differs from round-one history');
  same(hash(readFileSync(carried)),config.scopeLedger.sha256,'Imported scope pin');
  const carry=load(join(project,'carry-forward.json'));same(carry.decisionIds,input.decisions.map(d=>d.id),'Carry-forward IDs');
 }
 for(const p of files(join(run,'attempts')).filter(p=>p.endsWith('/request.json')&&!p.includes('/workspace/'))){
  const request=load(p),dir=dirname(p),review=request.kind==='review';
  if(!review){must(!('scopeLedger' in request)&&!('scopeInstructions' in request),'Builder received evaluator ledger');
   const provenance=join(dir,'provenance.json');if(existsSync(provenance)){const r=load(provenance),ids=sessions(join(dir,'stdout.log'));same(ids,r.providerSessions,'Builder session events');must(ids.length>0,'No live builder session');same(r.requestedModel,'gpt-6.1-terra','Builder model');providers.push({round,project:name,role:request.kind,attempt:request.attempt,request:p,...r});}
   continue;
  }
  validateScope(request.scopeLedger,bundle);prefix(ledger.decisions,request.scopeLedger.decisions,'Reviewer history diverges');prefix(request.scopeLedger.decisions,input.decisions,'Reviewer omitted imported history');
  const provenance=join(dir,'review-agent-provenance.json');if(existsSync(provenance))for(const r of load(provenance)){
   const log=join(dir,r.role+'-stdout.jsonl'),ids=sessions(log);same(ids,r.providerSessions,'Reviewer session events');must(ids.length>0,'No live reviewer session');same(r.requestedModel,'gpt-6.1-sol','Reviewer model');
   providers.push({round,project:name,attempt:request.attempt,request:p,...r});
  }
  const final=join(dir,'response.json');if(!existsSync(join(dir,'scope-history-audit.json'))) {reviews.push({round,project:name,request:p,completed:false});continue;}
  const proposal=load(join(dir,'proposal-response.json')),scoped=load(join(dir,'scope-response.json')),audit=load(join(dir,'scope-history-audit.json'));
  same(applyScope(proposal,scoped,request),load(final),'Adjudicated response changed');same(audit.requestHash,request.requestHash,'History audit request');same(audit.ledgerSha256,hash(JSON.stringify(request.scopeLedger)),'History audit ledger');same(audit.historyAudit,scoped.historyAudit,'History audit rows');
  const findings=load(final).findings.map(f=>{const mapping=scopeMapping(request.scopeLedger,f);return {goalId:f.goalId,entryId:f.entryId,classification:f.classification,scope:f.scope,mappingError:mapping.error??null,reusedId:!!mapping.old,conflict:!!mapping.conflict};});
  reviews.push({round,project:name,request:p,completed:true,inventory:historyExpectations(request.scopeLedger),historyAudit:audit.historyAudit,findings});
 }
 for(const a of result.attempts)must(providers.some(p=>p.round===round&&p.project===name&&p.attempt===a.attempt&&['build','repair'].includes(p.role)),'Missing builder provider evidence');
 must(providers.some(p=>p.round===round&&p.project===name&&p.role==='reviewer'),'Missing live review');must(providers.some(p=>p.round===round&&p.project===name&&p.role==='scope'),'Missing live adjudication');
 const scores=result.attempts.map(a=>({attempt:a.attempt,...Object.fromEntries(['visible','heldout','corpus'].map(split=>[split,{pass:a[split].filter(r=>r.status==='pass').length,fail:a[split].filter(r=>r.status==='fail').length,infrastructure:a[split].filter(r=>r.status==='infrastructure').length,total:a[split].length}]))}));
 runs.push({round,project:name,scores,inputManifest:join(project,'input-manifest.json'),scopeInput:input,scopeLedger:ledger,report:result});
}
for(const p of files(join(root,'diagnostics')).filter(p=>p.endsWith('/summary.json'))){const d=load(p);if(d.targets){must(d.sourceInputsUnchanged,'Diagnostic inputs changed');for(const t of d.targets)verify(t.source,t.identity);diagnostics.push({path:p,...d});}}
// Completion requires qualified originals and exactly one complete overlay per project.
for(const name of ['kanboard','mermaid']){
 const baselinePath=join(root,'diagnostics',name,name==='mermaid'?'baseline-browser-v1':'baseline','summary.json');
 const baseline=diagnostics.find(d=>d.path===baselinePath);
 must(baseline&&baseline.project===name&&baseline.mode==='baseline','Missing qualified diagnostic baseline: '+name);
 same(baseline.targets.length,1,'Baseline target count');
 const original=baseline.targets[0];must(original.qualified===true&&original.id==='original','Unqualified original');
 same(resolve(original.source),resolve(join(root,'projects',name,'original-adapter')),'Baseline source path');
 const expectedDefects=name==='kanboard'?['kanboard-heldout-19','kanboard-visible-19']:[];
 same(original.rows.filter(r=>r.status!=='pass').map(r=>r.id).sort(),expectedDefects,'Unexpected baseline failures');
 must(original.rows.every(r=>r.status==='pass'||r.status==='fail'),'Baseline infrastructure');
 const overlays=diagnostics.filter(d=>d.project===name&&d.mode==='attempts');
 same(overlays.length,1,'Require exactly one attempts diagnostic summary: '+name);
 const expected=[];
 for(const round of ['round-1','round-2']){
  const dir=join(root,round,'runs',name,'attempts');
  for(const n of readdirSync(dir).filter(n=>/^\d+$/.test(n))){
   const frozen=completed(join(dir,n,'freeze'));if(!frozen)continue;
   expected.push({id:round+'-attempt-'+n,round,attempt:Number(n),source:frozen.result.candidate,identity:frozen.result.identity.files});
  }
 }
 must(expected.length>0,'No frozen diagnostic targets');
 const observed=overlays[0].targets;
 same(observed.length,expected.length,'Missing or extra diagnostic targets');
 same(new Set(observed.map(t=>t.id)).size,observed.length,'Duplicate diagnostic targets');
 for(const e of expected){const t=observed.find(t=>t.id===e.id);must(t,'Missing frozen artifact diagnostic: '+e.id);
  same(t.round,e.round,'Diagnostic round');same(t.attempt,e.attempt,'Diagnostic attempt');
  same(resolve(t.source),resolve(e.source),'Diagnostic frozen source');same(t.identity,e.identity,'Diagnostic frozen identity');
  same(t.rows.length,original.rows.length,'Diagnostic corpus size');
  same(t.rows.map(r=>[r.split,r.suite,r.id,r.goalId,r.entryId]),original.rows.map(r=>[r.split,r.suite,r.id,r.goalId,r.entryId]),'Diagnostic case identities');
  must(t.rows.every(r=>['pass','fail','infrastructure'].includes(r.status)),'Invalid diagnostic status');
  same(t.score,{pass:t.rows.filter(r=>r.status==='pass').length,total:t.rows.length,infrastructure:t.rows.filter(r=>r.status==='infrastructure').length},'Diagnostic score');
 }
}
const uniqueSessions=new Set(providers.flatMap(p=>p.providerSessions));
for(const [p,sha]of evidence)same(hash(readFileSync(p)),sha,'Evidence changed during audit');verify(runtime,runtimeFiles);
const result={version:1,status:'complete',createdAt:new Date().toISOString(),runtime,runtimeFiles,sourceInputsUnchanged:true,checksExecuted:false,modelsDispatched:false,runs,providers,providerSessionCount:uniqueSessions.size,reviews,diagnostics,diagnosticTargetCount:diagnostics.reduce((n,d)=>n+d.targets.length,0),findings:{mapped:reviews.flatMap(r=>r.findings??[]).length,reusedIds:reviews.flatMap(r=>r.findings??[]).filter(f=>f.reusedId).length,mappingErrors:reviews.flatMap(r=>r.findings??[]).filter(f=>f.mappingError).length,proposedConflicts:reviews.flatMap(r=>r.findings??[]).filter(f=>f.conflict).length,unresolvedDecisions:runs.reduce((n,r)=>n+r.scopeLedger.decisions.slice(r.scopeInput.decisions.length).filter(d=>d.disposition==='unresolved').length,0)},evidence:Object.fromEntries(evidence),limitations:['Identity checks enforce exact IDs/text and prohibit ordinary binding reversals; they cannot prove semantic equivalence of differently worded expectations or detect every paraphrase evasion.','Actual provider session IDs establish dispatched sessions and requested roles/models, not independent proof of backend model weights.','Legacy diagnostics are supplemental, not ledger acceptance. Missing diagnostics are not silently treated as passes.','Read isolation is instruction-based. No convergence claim; acceptance excludes quarantined or unresolved scope.']};
writeFileSync(output,JSON.stringify(result,null,2)+'\n',{flag:'wx'});console.log(JSON.stringify({output,runs:runs.length,providerSessions:uniqueSessions.size,diagnosticTargets:result.diagnosticTargetCount,findings:result.findings}));
