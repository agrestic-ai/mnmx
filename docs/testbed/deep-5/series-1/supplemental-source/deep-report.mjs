/** Interpreted report: keep raw driver verdicts and explicitly distinguish infrastructure rechecks. */
import {readFileSync,writeFileSync,existsSync,realpathSync,lstatSync} from 'node:fs';
import {resolve,join,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {main} from './deep-suite.mjs';
import {checkedAttempts} from './deep-evidence.mjs';
const read=p=>JSON.parse(readFileSync(p,'utf8'));
const all=rows=>Boolean(rows?.length)&&rows.every(r=>r.status==='pass');
export function validateReviewResponse(request,response){
 if(response.requestHash!==request.requestHash||response.model!==request.model||typeof response.agentId!=='string'||!response.agentId||!['pass','fail'].includes(response.verdict)||!Array.isArray(response.findings)||response.verdict==='pass'&&response.findings.length||response.verdict==='fail'&&!response.findings.length)throw Error('Invalid review response');
 const report=response.reportPath;if(typeof report!=='string'||!resolve(report).startsWith(resolve(request.reviewOutput)+sep)||!realpathSync(report).startsWith(realpathSync(request.reviewOutput)+sep)||!lstatSync(report).isFile()||!readFileSync(report).length)throw Error('Invalid review report evidence');
}
export function movements(before,after){return after.map(r=>({id:r.id,before:before.find(x=>x.id===r.id)?.status,after:r.status}));}
export function classify(attempts){
 const first=attempts[0],last=attempts.at(-1);
 const transitions=attempts.slice(1).map((a,i)=>({from:attempts[i].attempt,to:a.attempt,visible:movements(attempts[i].effectiveVisible,a.effectiveVisible),heldout:movements(attempts[i].heldout,a.heldout)}));
 const regressions=Object.fromEntries(['visible','heldout'].map(split=>[split,transitions.flatMap(t=>t[split].filter(r=>r.before==='pass'&&r.after!=='pass').map(r=>({...r,from:t.from,to:t.to})))]));
 return {visibleRepairSuccess:!all(first?.effectiveVisible)&&all(last?.effectiveVisible),reviewRepairSuccess:first?.reviewVerdict==='fail'&&last?.reviewVerdict==='pass',heldoutRecovery:!all(first?.heldout)&&all(last?.heldout),accepted:all(last?.effectiveVisible)&&all(last?.heldout)&&last?.reviewVerdict==='pass',regressions,transitions};
}
export async function report(root){
 await main('report',root); // Verifies all pinned inputs and sealed histories.
 const raw=read(join(root,'summary.json'));
 const projects=raw.projects.map(p=>{
  let environmentOnlyContinuations=0;
  const checked=checkedAttempts(join(root,p.project,'run')).map(a=>{
   const original=read(join(root,p.project,'run/requests',`review-${a.attempt}/response.json`));
   const correction=join(root,p.project,`review-correction-${a.attempt}/response.json`);let review=original;
   if(existsSync(correction)){review=read(correction);if(original.verdict!=='accept'||review.verdict!=='pass'||JSON.stringify({...original,verdict:'pass'})!==JSON.stringify(review))throw Error('Unsupported schema correction');}
   validateReviewResponse(read(join(root,p.project,'run/requests',`review-${a.attempt}/request.json`)),review);
   if(original.agentId!==review.agentId)throw Error('Schema correction changed reviewer');
   return {...a,visible:read(join(a.directory,'check/attempt-0/results.json')),heldout:read(join(root,p.project,`heldout-${a.attempt}/attempt-0/results.json`)),reviewVerdict:review.verdict,review,reviewSchemaCorrection:existsSync(correction)?correction:null};
  });
  const attempts=checked.map((a,i)=>{
   let effectiveVisible=a.visible,environmentRecheck=null;
   const path=join(root,p.project,`environment-recheck-${a.attempt}`);
   if(existsSync(path)){
    if(!a.visible.every(r=>r.status==='fail'&&r.details?.includes('listen EPERM')))throw Error('Recheck cannot override arbitrary failures');
    const before=read(join(a.directory,'check/attempt-0/artifact.json')).files;
    const after=read(join(path,'attempt-0/artifact.json')).files;
    if(JSON.stringify(before)!==JSON.stringify(after))throw Error('Environment recheck changed artifact');
    effectiveVisible=read(join(path,'attempt-0/results.json'));environmentRecheck=path;
    if(JSON.stringify(a.visible.map(r=>r.id))!==JSON.stringify(effectiveVisible.map(r=>r.id)))throw Error('Recheck case IDs changed');
    const originalConfig=read(join(a.directory,'check/config.json')),recheckConfig=read(join(path,'config.json'));
    // Both commands point to immutable byte-identical visible suite content, verified by sealed histories.
    const originalPins=read(join(a.directory,'check/pinned-inputs.json')),recheckPins=read(join(path,'pinned-inputs.json'));
    for(const key of ['probes','requirements','engine','harness','replay'])if(JSON.stringify(originalPins[key])!==JSON.stringify(recheckPins[key]))throw Error('Recheck '+key+' differ');
    const semanticConfig=c=>({maxRepairs:c.maxRepairs,timeoutMs:c.timeoutMs,suites:c.suites.map(s=>({id:s.id,command:s.command,cases:read(s.cases)}))});
    if(JSON.stringify(semanticConfig(originalConfig))!==JSON.stringify(semanticConfig(recheckConfig)))throw Error('Recheck commands or cases differ');
    if(!['pass','exhausted'].includes(read(join(path,'driver.json')).status))throw Error('Incomplete environment recheck');
   }
   if(i>0&&checked[i-1].reviewVerdict==='pass'&&checked[i-1].review.findings.length===0&&p.project==='stateful-service'&&checked[i-1].visible.every(r=>r.status==='fail'&&r.details?.includes('listen EPERM'))&&existsSync(join(root,p.project,`environment-recheck-${checked[i-1].attempt}/attempt-0/results.json`))&&all(read(join(root,p.project,`environment-recheck-${checked[i-1].attempt}/attempt-0/results.json`)))){
    const before=read(join(checked[i-1].directory,'check/attempt-0/artifact.json')).files,after=read(join(a.directory,'check/attempt-0/artifact.json')).files;
    if(JSON.stringify(before)===JSON.stringify(after))environmentOnlyContinuations++;
   }
   return {...a,effectiveVisible,environmentRecheck};
  });
  return {...p,attempts,rawDriverStatus:p.status,environmentOnlyContinuations,...classify(attempts)};
 });
 const summary={goalsFixed:true,sealedHistoriesVerified:true,totalAttempts:projects.reduce((n,p)=>n+p.attempts.length,0),accepted:projects.filter(p=>p.accepted).length,visibleRepairSuccesses:projects.filter(p=>p.visibleRepairSuccess).length,reviewRepairSuccesses:projects.filter(p=>p.reviewRepairSuccess).length,heldoutRecoveries:projects.filter(p=>p.heldoutRecovery).length,environmentOnlyContinuations:projects.reduce((n,p)=>n+p.environmentOnlyContinuations,0),regressions:Object.fromEntries(['visible','heldout'].map(s=>[s,projects.reduce((n,p)=>n+p.regressions[s].length,0)])),projects};
 writeFileSync(join(root,'analysis.json'),JSON.stringify(summary,null,2)+'\n');
 const count=rows=>`${rows.filter(r=>r.status==='pass').length}/${rows.length}`;
 let md='# Deeper cohort: interpreted results\n\nAll goals and checks were frozen before live Terra builds. Repairs received visible and independent Sol findings only. Heldout checks ran after all live repair loops ended. Every attempt is retained.\n\n| Project | Attempts | Visible first → final | Heldout first → final | Sol first → final | Final evaluated acceptance |\n| --- | --- | --- | --- | --- | --- |\n';
 for(const p of projects){const a=p.attempts[0],b=p.attempts.at(-1);md+=`| ${p.project} | ${p.attempts.length} | ${count(a.effectiveVisible)} → ${count(b.effectiveVisible)} | ${count(a.heldout)} → ${count(b.heldout)} | ${a.reviewVerdict} → ${b.reviewVerdict} | ${p.accepted?'pass':'fail'} |\n`;}
 md+='\n## Infrastructure correction\n\nThe original service probe process could not bind loopback (listen EPERM). Those raw rows and driver verdicts remain untouched. The service artifacts with environmentRecheck paths in analysis.json were separately rechecked using the unchanged registered suite in an environment permitting local HTTP; artifact and probe hashes match. The table uses those explicit rechecks. Permission failures are not counted as product failures, and environment-only unchanged continuations are not repairs. Raw results.md/summary.json remain available to audit the original driver behavior.\n\n## Protocol correction\n\nTwo repaired-artifact Sol reviews returned the unsupported word accept. The live drivers correctly stopped with protocol errors. The same reviewers appended schema-only pass corrections outside the preserved run, retaining original hashes, findings and evidence. Interpreted results include these fully checked frozen attempts even though the raw driver never appended them to its completed-attempt list. Neither original responses nor driver records were rewritten.\n\n## Interpretation\n\nVisible repair success counts initially failing visible suites that become green. Review repair success separately counts an initial reproduced scoped Sol failure followed by passing review. Heldout recovery is reported independently; heldout regressions include every pass→nonpass transition, including intermediate failures. Finite acceptance is not proof of full feature completeness. These are scoped functional adaptations, not full upstream recreations, and instruction-based filesystem isolation is not a sandbox.\n';
 md+=`\nTotals: ${summary.totalAttempts} preserved attempts; ${summary.visibleRepairSuccesses} visible-suite repair successes; ${summary.reviewRepairSuccesses} reviewed-failure recoveries; ${summary.heldoutRecoveries} heldout recoveries; ${summary.regressions.visible} visible and ${summary.regressions.heldout} heldout regressions; ${summary.environmentOnlyContinuations} unchanged environment-only continuations.\n`;
 writeFileSync(join(root,'analysis.md'),md);return {...summary,projects:undefined};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){try{console.log(JSON.stringify(await report(resolve(process.argv[2]??'docs/testbed/deep-5/series-1')),null,2));}catch(e){console.error(e.stack);process.exitCode=1;}}
