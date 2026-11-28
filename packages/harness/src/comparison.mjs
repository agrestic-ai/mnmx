import {existsSync,mkdirSync,readdirSync,realpathSync} from 'node:fs';
import {dirname,join,resolve,relative,sep} from 'node:path';
import {isDeepStrictEqual} from 'node:util';
import {completed,hash,read,save} from './storage.mjs';
import {probeSource,repeated,validationRounds} from './probes.mjs';

function collect(run,label,corpus,omissions){
 for(const {attempt} of run.attempts){
  const dir=join(run.output,'attempts',String(attempt));
  for(const validation of validationRounds(dir)){
   const round=validation.round;
   const review=completed(join(dir,round?'evidence-review-'+round:'review'));
   const request=read(join(review.dir,'request.json'));
   const add=(file,metadata)=>{
    const origin={run:label,attempt,round,file,...metadata};
    let source;
    try{source=probeSource(request.probes,file);}
    catch(error){omissions.push({...origin,reason:error.message});return;}
    const sha256=hash(source);
    if(!corpus.has(sha256))corpus.set(sha256,{source,origins:[]});
    corpus.get(sha256).origins.push(origin);
   };
   for(const row of [...validation.result.accepted,...validation.result.quarantined]){
    const {goalId,entryId,probe}=row.finding;
    add(probe,{goalId,entryId,finding:row.index,disposition:row.reason??'accepted'});
   }
   const diagnostics=join(request.probes,'comparison');
   if(existsSync(diagnostics)){
    for(const file of readdirSync(diagnostics).sort().filter(f=>f.endsWith('.mjs')))add(join('comparison',file),{disposition:'coverage'});
   }
  }
 }
}

export async function compareReports(left,right,output,verifyReport){
 const runs=[left,right].map(path=>{
  const root=realpathSync(resolve(path));
  if(existsSync(join(root,'.lock')))throw Error('Cannot compare a locked run');
  const report=verifyReport(root),config=read(join(root,'config.json')),pins=read(join(root,'pins.json'));
  if(!config.reviewerProbes||!pins.reference)throw Error('Comparison requires pinned reviewerProbes originals');
  if(!['pass','exhausted'].includes(report.status))throw Error('Comparison requires terminal runs');
  return {root,report,config,pins,final:report.attempts.at(-1)};
 });
 const [a,b]=runs;
 if(a.root===b.root)throw Error('Provide two distinct runs');
 for(const field of ['reference','bundle','checks']){
  if(!isDeepStrictEqual(a.pins[field].files,b.pins[field].files))throw Error('Runs differ in pinned '+field);
 }
 let dest=resolve(output),ancestor=dest;
 while(!existsSync(ancestor))ancestor=dirname(ancestor);
 dest=resolve(realpathSync(ancestor),relative(ancestor,dest));
 if(existsSync(dest))throw Error('Comparison output already exists');
 for(const {root,pins} of runs){
  for(const input of [root,pins.bundle.path,pins.checks.path,pins.reference.path,pins.source?.path].filter(Boolean)){
   const path=realpathSync(input);
   if(dest.startsWith(path+sep))throw Error('Comparison output must be separate from run inputs and artifacts');
  }
 }
 const corpus=new Map(),omissions=[];
 collect(a.report,'left',corpus,omissions);collect(b.report,'right',corpus,omissions);
 const config={};
 for(const field of ['timeoutMs','repetitions'])config[field]=Math.max(...runs.map(r=>r.config.reviewerProbes[field]));
 mkdirSync(dirname(dest),{recursive:true});mkdirSync(dest);
 const probes=[];
 for(const [sha256,{source,origins}] of [...corpus].sort(([a],[b])=>a.localeCompare(b))){
  const results={};
  for(const [target,path] of Object.entries({original:join(a.root,'reference'),left:a.final.candidate,right:b.final.candidate})){
   results[target]=await repeated(source,path,join(dest,sha256,target),config);
  }
  probes.push({sha256,origins,results});
 }
 for(const r of runs)verifyReport(r.root);
 const historical=r=>({run:r.root,status:r.report.status,finalAttempt:r.final.attempt,candidate:r.final.candidate,archiveSha256:r.final.artifact.archiveSha256,visible:r.final.mechanicalVerdict,rawReview:r.final.rawReviewVerdict,effectiveReview:r.final.reviewVerdict,heldoutPassed:r.final.heldoutPassed});
 const result={schemaVersion:1,output:dest,reference:a.pins.reference,config,left:historical(a),right:historical(b),probes,omissions};
 save(join(dest,'comparison.json'),result);return result;
}
