import {readFileSync,writeFileSync,mkdirSync,existsSync,cpSync,readdirSync,realpathSync,renameSync} from 'node:fs';
import {resolve,dirname,join,relative} from 'node:path';
import {fileURLToPath} from 'node:url';
import {randomUUID} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {hash,read,save,manifest,verify,seal,verifySeal,lock,nextExecution,completed,complete,assertPlainDirectory} from './storage.mjs';
import {argv,execute} from './process.mjs';
import {loadGoals,normalize,responseSchema,validateResponse,validateResults,measure} from './contracts.mjs';
const sourceRoot=fileURLToPath(new URL('.',import.meta.url));
const engineRoot=dirname(fileURLToPath(import.meta.resolve('@agrestic/engine')));
const inside=(a,b)=>a===b||a.startsWith(b+'/');
const exists=p=>existsSync(p);
function statusWrite(root,value){const path=join(root,'status.json'),tmp=path+'.'+randomUUID();writeFileSync(tmp,JSON.stringify(value,null,2)+'\n');renameSync(tmp,path);}
function assertSources(root){
 const pin=read(join(root,'pins.json'));
 if(hash(readFileSync(join(root,'config.json')))!==pin.config)throw Error('Frozen config changed');
 if(hash(readFileSync(pin.configPath))!==pin.originalConfig)throw Error('Original config changed; start a new run');
 verify(pin.bundle.path,pin.bundle.files);verify(join(root,'requirements'),pin.bundle.files);
 verify(pin.checks.path,pin.checks.files);verify(join(root,'checks'),pin.checks.files);
 if(pin.source){verify(pin.source.path,pin.source.files);verify(join(root,'initial-source'),pin.source.files);}
 verify(sourceRoot,pin.harness);verify(engineRoot,pin.engine);
 // Only harness-owned execution directories are seals, never files in candidate projects.
 for(const name of readdirSync(join(root,'attempts')))for(const phase of ['build','freeze','visible','review','heldout']){const path=join(root,'attempts',name,phase);if(!exists(path))continue;for(const execution of readdirSync(path).filter(x=>/^execution-\d+$/.test(x))){const dir=join(path,execution);if(exists(join(dir,'seal.json')))verifySeal(dir);}if(exists(join(path,'complete.json')))completed(path);}
 for(const name of readdirSync(join(root,'attempts'))){const dir=join(root,'attempts',name);if(!exists(join(dir,'result.json')))continue;const expected=attemptRecord(dir,Number(name));if(JSON.stringify(read(join(dir,'result.json')))!==JSON.stringify(expected))throw Error('Attempt result changed: '+dir);if(JSON.stringify(read(join(dir,'visible.json')))!==JSON.stringify(completed(join(dir,'visible')).result))throw Error('Visible feedback changed: '+dir);}
}
function attemptRecord(dir,n){const frozen=completed(join(dir,'freeze')),visible=completed(join(dir,'visible')),reviewed=completed(join(dir,'review'));if(!frozen||!visible||!reviewed)throw Error('Attempt references incomplete stages');const response=read(reviewed.result.responsePath);return {attempt:n,candidate:frozen.result.candidate,artifact:frozen.result.identity,visiblePath:join(dir,'visible.json'),reviewPath:reviewed.result.responsePath,mechanicalVerdict:visible.result.passed?'pass':'fail',reviewVerdict:response.verdict,passed:visible.result.passed&&response.verdict==='pass'};}

async function stage(root,path,operation){
 assertSources(root);
 const old=completed(path);if(old)return old;
 // Recover the exact crash window between sealing successful evidence and publishing its pointer.
 if(exists(path))for(const name of readdirSync(path).filter(x=>/^execution-\d+$/.test(x)).sort()){
  const dir=join(path,name);if(exists(join(dir,'seal.json'))&&exists(join(dir,'result.json'))){verifySeal(dir);const result=read(join(dir,'result.json'));save(join(path,'complete.json'),{execution:name,sealHash:hash(readFileSync(join(dir,'seal.json'))),result});return {dir,result};}
 }
 const dir=nextExecution(path);
 try{
  const result=await operation(dir);assertSources(root);save(join(dir,'result.json'),result);return complete(path,dir,result);
 }catch(e){
  if(!exists(join(dir,'error.json')))save(join(dir,'error.json'),{error:e.message,time:new Date().toISOString()});
  if(!exists(join(dir,'seal.json')))seal(dir);throw e;
 }
}
function feedbackFor(root,n){
 if(!n)return null;
 const prev=read(join(root,'attempts',String(n-1),'result.json'));
 const visible=read(prev.visiblePath),review=read(prev.reviewPath);
 const config=read(join(root,'config.json'));
 const cases=config.checks.visible.flatMap(s=>read(join(root,'checks',s.cases)));
 return {attempt:n-1,failed:cases.filter(c=>visible.results.find(r=>r.id===c.id)?.status!=='pass').map(c=>({...c,observed:visible.results.find(r=>r.id===c.id)})),reviewFindings:review.findings,reviewSummary:review.summary,instructions:'Repair the unchanged requirements. Recheck previous passing behavior. Held-out results are unavailable.'};
}
async function dispatch(root,c,n,kind,priorCandidate){
 const path=join(root,'attempts',String(n),kind);
 return stage(root,path,async dir=>{
  const workspace=join(dir,'workspace');mkdirSync(workspace);const bundle=join(workspace,'requirements');cpSync(join(root,'requirements'),bundle,{recursive:true});const artifact=join(workspace,'artifact');
  if(priorCandidate)cpSync(priorCandidate,artifact,{recursive:true});else mkdirSync(artifact);
  const kindRole=kind==='review'?'reviewer':'builder',adapter=c.agents[kindRole];
  const responsePath=join(dir,'response.json');
  const request={version:1,kind:kind==='build'?(n?'repair':'build'):'review',attempt:n,workspace:artifact,bundle,responsePath,...(kind==='review'?{candidate:artifact,results:read(join(root,'attempts',String(n),'visible.json')).results}:n?{feedback:feedbackFor(root,n)}:{})};
  request.requestHash=hash(JSON.stringify(request));save(join(dir,'request.json'),request);
  const schema=responseSchema(request.kind);save(join(dir,'response-schema.json'),schema);
  const prompt=`You are the independent ${kindRole} in an Agrestic reconstruction run. This is a fresh session. Read every file in requirements, including exclusions. ${kind==='review'?'Review the candidate against the fixed acceptance entries; execute independent checks when useful. Any actionable finding must quote its exact goal entry and explain its scope. A different valid implementation is acceptable. Do not change the candidate.':'Implement ONLY the artifact directory from requirements'+(n?' and the supplied repair feedback.':' alone. Do not inspect the original source or other attempts.')} Do not install, import, proxy, or wrap the original target implementation as a substitute for rebuilding it. General-purpose dependencies are allowed. Do not inspect files outside this workspace, other runs, the original project, or held-out checks. Do not change requirements. Return only JSON matching the supplied schema; include requestHash verbatim. ${kind==='review'?'A pass has no findings; a fail needs at least one actionable finding.':'Include a concise implementation summary.'}\n\nRequest:\n${JSON.stringify(request,null,2)}\n`;
  writeFileSync(join(dir,'prompt.txt'),prompt,{flag:'wx'});
  const requestHash=hash(readFileSync(join(dir,'request.json'))),before=manifest(bundle),candidateBefore=kind==='review'?manifest(artifact):null;
  let command,input='';
  if(adapter.type==='codex'){
   command=[adapter.executable,'exec','--ignore-user-config','--ephemeral','--skip-git-repo-check','--model',adapter.model,'--sandbox',kind==='review'?'read-only':'workspace-write','--cd',workspace,'--json','-c','approval_policy="never"','--output-schema',join(dir,'response-schema.json'),'--output-last-message',responsePath,'-'];input=prompt;
  }else command=argv(adapter.command,{request:join(dir,'request.json'),response:responsePath,workspace:artifact,bundle,node:process.execPath});
  try{await execute(command,{cwd:workspace,dir,timeoutMs:c.agentTimeoutMs,input});}finally{assertSources(root);verify(bundle,before);if(candidateBefore)verify(artifact,candidateBefore);if(hash(readFileSync(join(dir,'request.json')))!==requestHash)throw Error('Agent request changed');}
  const response=read(responsePath);validateResponse(request,response,loadGoals(bundle).specs);
  // Actual provider events are evidence; a model name in a response is not identity proof.
  let sessions=[];if(adapter.type==='codex')for(const line of readFileSync(join(dir,'stdout.log'),'utf8').split('\n'))try{const e=JSON.parse(line);if(e.type==='thread.started')sessions.push(e.thread_id);}catch{}
  save(join(dir,'provenance.json'),{adapter:adapter.type,requestedModel:adapter.model??null,providerSessions:sessions,isolation:'trusted local commands; instruction-only read isolation; codex sandbox controls writes'});
  return {responsePath,artifact,kind:request.kind,requestHash:request.requestHash};
 });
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
 const root=realpathSync(resolve(output));assertSources(root);const c=read(join(root,'config.json'));const attempts=[];
 for(const name of readdirSync(join(root,'attempts')).filter(x=>/^\d+$/.test(x)).sort((a,b)=>Number(a)-Number(b))){const dir=join(root,'attempts',name);if(!exists(join(dir,'result.json')))continue;const record=read(join(dir,'result.json'));const visible=read(record.visiblePath).results;const heldoutStage=completed(join(dir,'heldout'));attempts.push({...record,visible,heldout:heldoutStage?.result.results??null,heldoutPassed:heldoutStage?.result.passed??null});}
 const transitions=attempts.slice(1).map((a,i)=>({from:attempts[i].attempt,to:a.attempt,visible:movement(attempts[i].visible,a.visible),heldout:a.heldout&&attempts[i].heldout?movement(attempts[i].heldout,a.heldout):null}));
 const last=attempts.at(-1);const terminal=last&&(last.passed||last.attempt===c.maxRepairs);const heldoutComplete=!c.checks.heldout.length||attempts.every(a=>a.heldout!==null);
 const status=terminal&&heldoutComplete?(last.passed&&(!c.checks.heldout.length||last.heldoutPassed)?'pass':'exhausted'):'incomplete';
 return {schemaVersion:1,output:root,status,goalsFixed:true,liveAccepted:!!last?.passed,heldoutComplete,totalAttempts:attempts.length,liveRepairSuccess:!!attempts.length&&!attempts[0].passed&&!!last.passed,repairSuccess:status==='pass'&&!!attempts.length&&!attempts[0].passed,transitions,attempts};
}
export async function resume(output){
 const root=realpathSync(resolve(output));const unlock=lock(root);
 try{
  assertSources(root);const c=read(join(root,'config.json'));statusWrite(root,{status:'running',pid:process.pid});
  for(let n=0;n<=c.maxRepairs;n++){
   const dir=join(root,'attempts',String(n));mkdirSync(dir,{recursive:true});
   let frozen;
   if(exists(join(dir,'result.json'))){frozen=completed(join(dir,'freeze'));if(!frozen)throw Error('Attempt lacks frozen candidate');}
   else{
    let source;
    if(n===0&&c.source)source=join(root,'initial-source');
    else{const previous=n?completed(join(root,'attempts',String(n-1),'freeze')).result.candidate:null;source=(await dispatch(root,c,n,'build',previous)).result.artifact;}
    frozen=await freeze(root,n,source,c);
    const visible=await checks(root,c,n,'visible',frozen);
    const vp=join(dir,'visible.json');if(!exists(vp))save(vp,visible.result);
    const reviewed=await dispatch(root,c,n,'review',frozen.result.candidate);const response=read(reviewed.result.responsePath);
    const result=attemptRecord(dir,n);
    save(join(dir,'result.json'),result);
   }
   const result=read(join(dir,'result.json'));
   if(result.passed||n===c.maxRepairs)break;
  }
  // Held-out checks never enter a request or feedback; run only after all live stages terminate.
  if(c.checks.heldout.length)for(const name of readdirSync(join(root,'attempts')).filter(x=>/^\d+$/.test(x)).sort((a,b)=>Number(a)-Number(b))){const n=Number(name);if(exists(join(root,'attempts',name,'result.json')))await checks(root,c,n,'heldout',completed(join(root,'attempts',name,'freeze')));}
  assertSources(root);const result=report(root);statusWrite(root,result);return result;
 }catch(e){statusWrite(root,{status:'interrupted',error:e.message,resume:`agrestic-harness resume ${root}`});throw e;}finally{unlock();}
}
export async function run(configPath,output){
 configPath=realpathSync(resolve(configPath));const c=normalize(read(configPath),dirname(configPath));let root=resolve(output);let ancestor=root;while(!exists(ancestor))ancestor=dirname(ancestor);root=resolve(realpathSync(ancestor),relative(ancestor,root));
 if(exists(root))throw Error('Output exists; use resume or a new directory');
 for(const input of [c.bundle,c.checks.root,c.source].filter(Boolean)){assertPlainDirectory(input);if(inside(root,input)||inside(input,root))throw Error('Run output must be separate from inputs');}
 mkdirSync(dirname(root),{recursive:true});const initializing=join(dirname(root),'.agrestic-initializing-'+randomUUID());mkdirSync(initializing);save(join(initializing,'config.json'),c);cpSync(c.bundle,join(initializing,'requirements'),{recursive:true});cpSync(c.checks.root,join(initializing,'checks'),{recursive:true});if(c.source)cpSync(c.source,join(initializing,'initial-source'),{recursive:true});mkdirSync(join(initializing,'attempts'));
 save(join(initializing,'pins.json'),{configPath,originalConfig:hash(readFileSync(configPath)),config:hash(readFileSync(join(initializing,'config.json'))),bundle:{path:c.bundle,files:manifest(c.bundle)},checks:{path:c.checks.root,files:manifest(c.checks.root)},source:c.source?{path:c.source,files:manifest(c.source)}:null,harness:manifest(sourceRoot),engine:manifest(engineRoot)});
 if(exists(root))throw Error('Output appeared during initialization; initialization evidence retained at '+initializing);renameSync(initializing,root);
 return resume(root);
}
