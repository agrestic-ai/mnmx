/** Live agent loop. A parent coordinator must dispatch every filesystem handoff. */
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,readdirSync,mkdirSync,cpSync,existsSync,lstatSync,realpathSync} from 'node:fs';
import {resolve,join,relative,isAbsolute,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {goal} from '../../src/index.ts';
import {demonstratedEntries} from './replay.mjs';
import {runLoop} from './loop.mjs';
import {execFileSync} from 'node:child_process';
import {responseSchema,validateResponse} from './handoff-response.mjs';
const hash=x=>createHash('sha256').update(x).digest('hex');
const read=p=>JSON.parse(readFileSync(p,'utf8'));
const save=(p,x)=>writeFileSync(p,JSON.stringify(x,null,2)+'\n',{flag:'wx'});
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const inside=(root,p)=>p.startsWith(root+sep);
const overlap=(a,b)=>a===b||inside(a,b)||inside(b,a);
function manifest(root){
  const out={};
  function walk(p){for(const e of readdirSync(p,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name))){
    const f=join(p,e.name);if(e.isSymbolicLink())throw Error(`Symlink forbidden: ${f}`);
    if(e.isDirectory())walk(f);else if(e.isFile())out[relative(root,f)]=hash(readFileSync(f));else throw Error(`Unsupported file: ${f}`);
  }}walk(root);return out;
}
function verify(p,m){if(!equal(manifest(p),m))throw Error(`Pinned input changed: ${p}`);}
function readableEvidence(root,p){
  if(typeof p!=='string'||!isAbsolute(p)||!inside(root,resolve(p))||!inside(realpathSync(root),realpathSync(p))||!lstatSync(p).isFile())throw Error('Review evidence must be a file inside reviewOutput');
  if(!readFileSync(p).length)throw Error('Review evidence cannot be empty');
}
function movement(previous,current){
  if(!previous)return {regressions:[],repaired:[]};
  return {regressions:current.filter(r=>previous.find(x=>x.id===r.id)?.status==='pass'&&r.status!=='pass').map(r=>r.id),repaired:current.filter(r=>previous.find(x=>x.id===r.id)?.status!=='pass'&&r.status==='pass').map(r=>r.id)};
}
export async function runLiveLoop(config){
  const c=structuredClone(config);
  for(const k of ['bundle','suiteRoot','output']){if(typeof c[k]!=='string'||!isAbsolute(c[k]))throw Error(`${k} must be absolute`);c[k]=resolve(c[k]);}
  if(existsSync(c.output))throw Error(`Output already exists: ${c.output}`);
  if(typeof c.project!=='string'||!c.project.trim())throw Error('project required');
  c.maxResponseCorrections??=0;c.maxRepairs??=2;c.timeoutMs??=10000;c.agentTimeoutMs??=1200000;c.models??={builder:'gpt-6.1-terra',reviewer:'gpt-6.1-sol'};
  if(!Number.isInteger(c.maxResponseCorrections)||c.maxResponseCorrections<0)throw Error('Invalid response correction budget');
  if(!Number.isInteger(c.maxRepairs)||c.maxRepairs<0||![c.timeoutMs,c.agentTimeoutMs].every(x=>Number.isInteger(x)&&x>0))throw Error('Invalid budget or timeout');
  if(c.models.builder!=='gpt-6.1-terra'||c.models.reviewer!=='gpt-6.1-sol')throw Error('Live loop requires Terra builders and Sol reviewers');
  for(const p of [c.bundle,c.suiteRoot])if(overlap(c.output,p)||overlap(resolve(c.output),realpathSync(p)))throw Error('Output must be separate from inputs');
  mkdirSync(c.output,{recursive:true});
  const summary={schemaVersion:3,status:'running',transport:'filesystem-handoff',provenance:'Parent coordinator must dispatch fresh tool subagents and record their actual identities; response JSON alone does not attest execution or model.',project:c.project,output:c.output,maxRepairs:c.maxRepairs,attempts:[],agents:[],protocolCorrections:[],acceptanceRecovery:false,fixedCaseRepairSuccess:false,reviewOnlyRecovery:false};
  const publish=()=>writeFileSync(join(c.output,'driver.json'),JSON.stringify(summary,null,2)+'\n');
  publish();
  try{
    if(c.preflight){if(!Array.isArray(c.preflight)||!c.preflight.length||c.preflight.some(x=>typeof x!=='string'))throw Error('Preflight must be argv');try{const stdout=execFileSync(c.preflight[0],c.preflight.slice(1),{encoding:'utf8',timeout:c.timeoutMs});save(join(c.output,'preflight.json'),{status:'pass',argv:c.preflight,stdout});}catch(e){summary.status='infrastructure';summary.error='Environment preflight failed';save(join(c.output,'preflight.json'),{status:'infrastructure',argv:c.preflight,error:e.message,stdout:String(e.stdout??''),stderr:String(e.stderr??'')});publish();return summary;}}
    const specs=read(join(c.bundle,'goals.json')),goals=specs.map(s=>goal(s));
    if(!goals.length||!Array.isArray(c.suites)||!c.suites.length)throw Error('Goals and suites required');
    const suiteIds=new Set();
    const suites=c.suites.map(s=>{
      if(!s.id||!/^[a-zA-Z0-9_-]+$/.test(s.id)||suiteIds.has(s.id))throw Error('Unique safe suite IDs required');suiteIds.add(s.id);
      if(typeof s.cases!=='string'||!isAbsolute(s.cases)||!inside(c.suiteRoot,resolve(s.cases))||!inside(realpathSync(c.suiteRoot),realpathSync(s.cases)))throw Error('Case specs must be inside suiteRoot');
      if(!Array.isArray(s.command)||!s.command.length||s.command.some(x=>typeof x!=='string'))throw Error('Command must be argv');
      const cases=read(s.cases);if(!Array.isArray(cases)||!cases.length)throw Error('Nonempty cases required');return {...s,cases};
    });
    const cases=suites.flatMap(s=>s.cases);demonstratedEntries(goals,cases,[]);
    if(goals.some(g=>!Object.keys(g.acceptance).length||Object.keys(g.acceptance).some(e=>!cases.some(x=>x.goalId===g.id&&x.entryId===e))))throw Error('Complete acceptance coverage required');
    const sourcePaths=[fileURLToPath(import.meta.url),fileURLToPath(new URL('./loop.mjs',import.meta.url)),fileURLToPath(new URL('./replay.mjs',import.meta.url)),fileURLToPath(new URL('./handoff-response.mjs',import.meta.url))];
    if(c.preflight?.[1]&&isAbsolute(c.preflight[1])&&existsSync(c.preflight[1]))sourcePaths.push(c.preflight[1]);
    const engineRoot=fileURLToPath(new URL('../../src/',import.meta.url));
    const pinned={requirements:manifest(c.bundle),probes:manifest(c.suiteRoot),engine:manifest(engineRoot),sources:Object.fromEntries(sourcePaths.map(p=>[p,hash(readFileSync(p))]))};
    save(join(c.output,'config.json'),c);save(join(c.output,'pinned-inputs.json'),pinned);
    const bundle=join(c.output,'requirements'),probes=join(c.output,'probes');cpSync(c.bundle,bundle,{recursive:true});cpSync(c.suiteRoot,probes,{recursive:true});
    const seals=new Map();
    const controlFiles=['config.json','pinned-inputs.json'].map(name=>[join(c.output,name),hash(readFileSync(join(c.output,name)))]);
    const verifyAll=()=>{for(const [p,h] of controlFiles)if(hash(readFileSync(p))!==h)throw Error(`Pinned control file changed: ${p}`);verify(c.bundle,pinned.requirements);verify(c.suiteRoot,pinned.probes);verify(bundle,pinned.requirements);verify(probes,pinned.probes);verify(engineRoot,pinned.engine);for(const [p,h] of Object.entries(pinned.sources))if(hash(readFileSync(p))!==h)throw Error(`Driver source changed: ${p}`);for(const [p,m] of seals)verify(p,m);};
    mkdirSync(join(c.output,'requests'));mkdirSync(join(c.output,'work'));
    async function handoff(kind,n,extra){
      verifyAll();const dir=join(c.output,'requests',`${kind}-${n}`);mkdirSync(dir);
      const request={kind,attempt:n,project:c.project,model:kind==='review'?c.models.reviewer:c.models.builder,responseSchema,submitHelper:fileURLToPath(new URL('./handoff-response.mjs',import.meta.url)),maxResponseCorrections:c.maxResponseCorrections,bundle,...extra,...(c.requireScopeGrounding?{scopeGrounding:{required:true,fields:['requirementQuote','scopeJustification'],rule:'Each actionable finding must quote a nonempty exact substring of its cited acceptance entry and explain why README scope exclusions do not exclude the behavior. Read all bundle files. Do not inspect held-out checks or other attempts.'}}:{}),instructions:kind==='review'?'Read every file in the fixed bundle, including README scope and exclusions, before inspecting the candidate. Independently review the frozen candidate against unchanged goal acceptance. Excluded or unspecified behavior is an observation, not an actionable finding. Write evidence and a report only inside reviewOutput. Mechanical results are separate evidence. Cite existing goalId and entryId in every actionable finding. Write response.json beside this request after completion.':'Use a fresh Terra agent to build or repair ONLY workspace against unchanged requirements. Preserve requirements, probes, prior attempts, requests and driver sources. Write response.json beside this request after completion.'};
      request.requestHash=hash(JSON.stringify(request));const path=join(dir,'request.json');save(path,request);
      writeFileSync(join(dir,'REQUEST.md'),`${request.instructions}\n\nThis is an externally dispatched filesystem handoff, not a provider CLI.\n\n${JSON.stringify(request,null,2)}\n`,{flag:'wx'});
      const pending=manifest(dir),end=Date.now()+c.agentTimeoutMs;
      let response;
      try{for(let revision=0;revision<=c.maxResponseCorrections;revision++){
        const responsePath=join(dir,revision?`response-${revision}.json`:'response.json');
        while(!existsSync(responsePath)){verifyAll();if(Date.now()>=end)throw Error(`${kind} handoff timeout`);await new Promise(r=>setTimeout(r,Math.min(200,end-Date.now())));}
        verifyAll();for(const [f,h] of Object.entries(pending))if(hash(readFileSync(join(dir,f)))!==h)throw Error('Agent request or prior response changed');
        try{response=read(responsePath);validateResponse(request,response);break;}catch(error){
          if(revision===c.maxResponseCorrections)throw error;
          if(extra.workspace){if(!existsSync(join(dir,'submitted-artifact')))cpSync(extra.workspace,join(dir,'submitted-artifact'),{recursive:true});seals.set(extra.workspace,manifest(extra.workspace));}
          const validation={status:'invalid_response',revision,error:error.message,nextResponse:`response-${revision+1}.json`,instructions:'Correct only the response protocol. Never overwrite prior responses or change the artifact. Use submitHelper to validate before writing.'};
          save(join(dir,`validation-${revision}.json`),validation);summary.protocolCorrections.push({kind,attempt:n,revision,error:error.message});publish();Object.assign(pending,manifest(dir));
        }
      }
        if(summary.agents.some(a=>a.agentId===response.agentId))throw Error('Each handoff requires a fresh agent');
        summary.agents.push({kind,attempt:n,requestedModel:request.model,reportedModel:response.model,agentId:response.agentId,requestHash:request.requestHash,provenance:'externally dispatched; coordinator must verify actual tool identity'});publish();
        return response;
      }finally{verifyAll();for(const [f,h] of Object.entries(pending))if(hash(readFileSync(join(dir,f)))!==h)throw Error('Agent request changed');seals.set(dir,manifest(dir));}
    }
    let workspace=join(c.output,'work','build-0');mkdirSync(workspace);
    await handoff('build',0,{workspace});seals.set(workspace,manifest(workspace));let first,previous;
    for(let n=0;n<=c.maxRepairs;n++){
      verifyAll();const dir=join(c.output,`attempt-${n}`);mkdirSync(dir);
      const checked=await runLoop({source:workspace,bundle,suiteRoot:probes,suites:c.suites.map(s=>({...s,cases:join(probes,relative(c.suiteRoot,s.cases))})),output:join(dir,'check'),maxRepairs:0,timeoutMs:c.timeoutMs,builder:{handoff:true,timeoutMs:c.agentTimeoutMs}});
      if(checked.status==='infrastructure'){summary.status='infrastructure';summary.error='Probe infrastructure failure; no repair scheduled';summary.infrastructureAttempt={attempt:n,directory:dir};seals.set(dir,manifest(dir));verifyAll();publish();return summary;}
      if(checked.status==='error')throw Error(`Mechanical check failed: ${checked.error}`);
      const checkDir=join(dir,'check','attempt-0'),candidate=join(checkDir,'candidate'),resultsPath=join(checkDir,'results.json'),measurementPath=join(checkDir,'measurement.json');
      const rows=read(resultsPath);first??=rows;
      seals.set(join(dir,'check'),manifest(join(dir,'check')));
      const reviewOutput=join(dir,'review');mkdirSync(reviewOutput);
      const review=await handoff('review',n,{candidate,results:resultsPath,measurement:measurementPath,reviewOutput});
      if(!['pass','fail'].includes(review.verdict)||!Array.isArray(review.findings))throw Error('Invalid reviewer verdict or findings');
      readableEvidence(reviewOutput,review.reportPath);
      for(const f of review.findings){
        if(!goals.some(g=>g.id===f.goalId&&Object.hasOwn(g.acceptance,f.entryId))||!['classification','expected','observed'].every(k=>typeof f[k]==='string'&&f[k].trim()))throw Error('Finding must cite existing acceptance and explain expected/observed behavior');
        readableEvidence(reviewOutput,f.evidence);
        if(c.requireScopeGrounding){const entry=specs.find(g=>g.id===f.goalId).acceptance[f.entryId];if(typeof f.requirementQuote!=='string'||!f.requirementQuote.trim()||!entry.includes(f.requirementQuote)||typeof f.scopeJustification!=='string'||!f.scopeJustification.trim())throw Error('Finding requires exact acceptance quote and scope justification');}
      }
      if(review.verdict==='fail'&&!review.findings.length)throw Error('Fail review requires actionable cited findings');
      if(review.verdict==='pass'&&review.findings.length)throw Error('Pass review cannot contain actionable findings');
      seals.set(reviewOutput,manifest(reviewOutput));
      const mechanicalPassed=checked.status==='pass',passed=mechanicalPassed&&review.verdict==='pass';
      const record={attempt:n,directory:dir,mechanicalVerdict:mechanicalPassed?'pass':'fail',reviewVerdict:review.verdict,passed,movement:{vsPrevious:movement(previous,rows),vsFirst:movement(first,rows)}};
      save(join(dir,'attempt.json'),record);summary.attempts.push(record);previous=rows;publish();
      const failed=cases.filter(x=>rows.find(r=>r.id===x.id)?.status!=='pass').map(x=>({...x,goal:specs.find(g=>g.id===x.goalId),observed:rows.find(r=>r.id===x.id)}));
      const feedback={attempt:n,failedCaseIds:failed.map(f=>f.id),failed,reviewerFindings:review.findings,reviewVerdict:review.verdict,mechanicalVerdict:record.mechanicalVerdict,measurement:read(measurementPath),instructions:'Unchanged goals and fixed cases apply. All suites rerun after each repair; avoid regressions.'};
      save(join(dir,'feedback.json'),feedback);seals.set(dir,manifest(dir));verifyAll();
      if(passed){summary.status='pass';break;}
      if(n===c.maxRepairs){summary.status='exhausted';break;}
      workspace=join(c.output,'work',`repair-${n+1}`);cpSync(candidate,workspace,{recursive:true});
      await handoff('repair',n+1,{workspace,feedback,feedbackPath:join(dir,'feedback.json')});seals.set(workspace,manifest(workspace));
    }
    verifyAll();summary.acceptanceRecovery=summary.attempts[0]?.passed===false&&summary.status==='pass';summary.fixedCaseRepairSuccess=summary.acceptanceRecovery&&first.some(r=>r.status!=='pass');summary.reviewOnlyRecovery=summary.acceptanceRecovery&&!summary.fixedCaseRepairSuccess;publish();return summary;
  }catch(error){summary.status='error';summary.error=error instanceof Error?error.message:String(error);publish();return summary;}
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  try{if(process.argv.length!==3)throw Error('Usage: node scripts/testbed/live-loop.mjs config.json');const result=await runLiveLoop(read(resolve(process.argv[2])));console.log(JSON.stringify(result,null,2));if(result.status!=='pass')process.exitCode=1;}catch(e){console.error(e.message);process.exitCode=1;}
}
