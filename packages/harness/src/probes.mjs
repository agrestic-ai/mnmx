import {readFileSync,writeFileSync,mkdirSync,cpSync,readdirSync,existsSync,realpathSync,lstatSync} from 'node:fs';
import {join,resolve,relative,isAbsolute} from 'node:path';
import {read,save,hash,manifest,verify,completed} from './storage.mjs';
import {execute} from './process.mjs';

// Admitted probes are sourced only from sealed validation stages. There is no
// mutable registry that can silently replace a previously accepted assertion.
export function validationRounds(dir){
 const names=readdirSync(dir).filter(x=>x==='validation'||/^evidence-validation-[1-9]\d*$/.test(x));
 return names.map(name=>({name,round:name==='validation'?0:Number(name.slice('evidence-validation-'.length))})).sort((a,b)=>a.round-b.round).flatMap(x=>{const stage=completed(join(dir,x.name));return stage?[{...x,...stage}]:[];});
}
export function acceptedProbes(root,before=Infinity){
 const probes=[];const seen=new Set();
 for(const name of readdirSync(join(root,'attempts')).filter(x=>/^\d+$/.test(x)&&Number(x)<before).sort((a,b)=>Number(a)-Number(b))){
  for(const stage of validationRounds(join(root,'attempts',name)))for(const p of stage.result.accepted){if(!seen.has(p.id)){seen.add(p.id);probes.push(p);}}
 }
 return probes;
}
export function quarantinedFindings(root,before=Infinity){
 const rows=[];
 for(const name of readdirSync(join(root,'attempts')).filter(x=>/^\d+$/.test(x)&&Number(x)<before).sort((a,b)=>Number(a)-Number(b)))for(const stage of validationRounds(join(root,'attempts',name)))for(const q of stage.result.quarantined)rows.push({id:'quarantine-'+hash(JSON.stringify([name,stage.round,q.index,q.finding])).slice(0,24),attempt:Number(name),round:stage.round,...q});
 return rows;
}
export function probeSource(directory,file){
 if(typeof file!=='string'||!file.endsWith('.mjs')||isAbsolute(file))throw Error('Probe must name a relative .mjs file');
 const path=resolve(directory,file),rel=relative(directory,path);
 if(rel==='..'||rel.startsWith('../')||isAbsolute(rel))throw Error('Probe path escapes proposal directory');
 if(!existsSync(path)||!lstatSync(path).isFile()||lstatSync(path).isSymbolicLink())throw Error('Probe file is missing or not a regular file');
 const real=realpathSync(path),realRel=relative(realpathSync(directory),real);
 if(realRel==='..'||realRel.startsWith('../')||isAbsolute(realRel))throw Error('Probe resolves outside proposal directory');
 return readFileSync(path);
}
export async function executeProbe(source,target,dir,config){
 mkdirSync(dir,{recursive:true});const artifact=join(dir,'target');cpSync(target,artifact,{recursive:true});const identity=manifest(artifact);
 const probe=join(dir,'probe.mjs');writeFileSync(probe,source,{flag:'wx'});const digest=hash(source);
 const work=join(dir,'work');mkdirSync(work);let result;
 try{
  const output=await execute([process.execPath,probe,artifact],{cwd:work,dir,timeoutMs:config.timeoutMs});
  result=JSON.parse(output);
  if(!result||typeof result!=='object'||Array.isArray(result)||Object.keys(result).sort().join(',')!=='detail,status'||!['pass','fail','infrastructure'].includes(result.status)||typeof result.detail!=='string')throw Error('Probe output must be exactly {status:pass|fail|infrastructure,detail:string}');
 }catch(e){result={status:'invalid',detail:e.message};}
 // A diagnostic must not mutate the target or its own assertion between runs.
 try{verify(artifact,identity);if(hash(readFileSync(probe))!==digest)throw Error('Probe modified its own executable');}
 catch(e){result={status:'invalid',detail:e.message};}
 save(join(dir,'observation.json'),result);return result;
}
async function repeated(source,target,dir,config){
 const observations=[];for(let i=0;i<config.repetitions;i++)observations.push(await executeProbe(source,target,join(dir,String(i)),config));
 const statuses=new Set(observations.map(x=>x.status));const status=statuses.size===1?observations[0].status:'flaky';
 return {status,observations};
}
export async function validateProposals(root,c,n,review,dir){
 const response=read(review.result.responsePath),request=read(join(review.dir,'request.json'));
 const candidate=completed(join(root,'attempts',String(n),'freeze')).result.candidate;
 const accepted=[],quarantined=[];let complete=true;
 for(const [index,finding] of response.findings.entries()){
  const probeDir=join(dir,'proposal-'+String(index).padStart(3,'0'));mkdirSync(probeDir);save(join(probeDir,'finding.json'),finding);
  const quarantine=(reason,detail,blocks=false)=>{if(blocks)complete=false;const row={index,finding,reason,detail,blocksAcceptance:blocks};quarantined.push(row);save(join(probeDir,'decision.json'),{disposition:'quarantined',...row});};
  if(finding.classification!=='explicit'){quarantine(finding.classification,'Finding is not explicitly required by the frozen goals');continue;}
  let source;try{source=probeSource(request.probes,finding.probe);}catch(e){quarantine('invalid-probe',e.message,true);continue;}
  writeFileSync(join(probeDir,'source.mjs'),source,{flag:'wx'});
  const original=await repeated(source,join(root,'reference'),join(probeDir,'original'),c.reviewerProbes);
  const observed=await repeated(source,candidate,join(probeDir,'candidate'),c.reviewerProbes);
  save(join(probeDir,'comparison.json'),{original,observed});
  if(['invalid','infrastructure','flaky'].includes(original.status)||['invalid','infrastructure','flaky'].includes(observed.status)){quarantine('unreliable-probe',JSON.stringify({original:original.status,candidate:observed.status}),true);continue;}
  if(original.status!=='pass'){quarantine('original-failed','The same executable did not pass on the pinned original');continue;}
  if(observed.status!=='fail'){quarantine('not-reproduced','The same executable did not fail on the candidate');continue;}
  const id='review-'+hash(JSON.stringify([finding.goalId,finding.entryId,hash(source)])).slice(0,24);
  const admitted={id,attempt:n,index,goalId:finding.goalId,entryId:finding.entryId,finding,sourcePath:join(probeDir,'source.mjs'),sha256:hash(source)};
  accepted.push(admitted);save(join(probeDir,'decision.json'),{disposition:'accepted',...admitted});
 }
 return {accepted,quarantined,complete,policy:'explicit reviewer classification, exact goal quote, stable original pass and candidate fail; scope classification remains a reviewer judgment'};
}
export async function runCorpus(root,c,probes,candidate,dir){
 const results=[];
 for(const p of probes){const source=readFileSync(p.sourcePath);if(hash(source)!==p.sha256)throw Error('Accepted probe changed: '+p.id);
  const observed=await repeated(source,candidate,join(dir,p.id),c.reviewerProbes);
  const status=observed.status;
  if(!['pass','fail'].includes(status))throw Error('Persistent probe cannot be evaluated reliably: '+p.id+' ('+status+')');
  results.push({id:p.id,goalId:p.goalId,entryId:p.entryId,status,detail:observed.observations.map(x=>x.detail).join('\n'),introducedAt:p.attempt});
 }
 return {probeIds:probes.map(p=>p.id),results,passed:results.every(r=>r.status==='pass')};
}
