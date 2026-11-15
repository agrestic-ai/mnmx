import {readFileSync,writeFileSync,readdirSync,existsSync} from 'node:fs';
import {join} from 'node:path';import {fileURLToPath} from 'node:url';import {createHash} from 'node:crypto';
const root=fileURLToPath(new URL('.',import.meta.url)),read=p=>JSON.parse(readFileSync(p,'utf8')),sha=p=>createHash('sha256').update(readFileSync(p)).digest('hex');
const stage=(d,p)=>existsSync(join(d,p,'complete.json'))?read(join(d,p,'complete.json')).result:null;
const score=rows=>rows?{pass:rows.filter(r=>r.status==='pass').length,total:rows.length,failures:rows.filter(r=>r.status!=='pass').map(r=>({id:r.id,status:r.status,detail:r.detail}))}:null;
const move=(a,b)=>a&&b?{fixed:b.filter(y=>a.some(x=>x.id===y.id&&x.status!=='pass')&&y.status==='pass').map(y=>y.id),regressed:b.filter(y=>a.some(x=>x.id===y.id&&x.status==='pass')&&y.status!=='pass').map(y=>y.id)}:null;
const projects=[];
for(const name of ['jq','ninja','memcached','kanboard','mermaid']){
 const run=join(root,'runs',name);if(!existsSync(join(run,'status.json')))continue;const state=read(join(run,'status.json')),attempts=[],executions=[],sources=[];
 for(const n of readdirSync(join(run,'attempts')).sort((a,b)=>Number(a)-Number(b))){const d=join(run,'attempts',n);
  for(const phase of ['build','review']){const p=join(d,phase);if(!existsSync(p))continue;for(const e of readdirSync(p).filter(x=>x.startsWith('execution-'))){const x=join(p,e),sessions=[];if(existsSync(join(x,'stdout.log')))for(const line of readFileSync(join(x,'stdout.log'),'utf8').split('\n'))try{const event=JSON.parse(line);if(event.type==='thread.started')sessions.push(event.thread_id);}catch{}executions.push({attempt:Number(n),phase,execution:e,sessions,error:existsSync(join(x,'error.json'))?read(join(x,'error.json')):null,roles:existsSync(join(x,'review-agent-provenance.json'))?read(join(x,'review-agent-provenance.json')):null});}}
  const v=stage(d,'visible'),h=stage(d,'heldout'),g=stage(d,'regressions'),c=stage(d,'corpus'),a=stage(d,'validation'),r=stage(d,'review');
  const response=r?read(r.responsePath):null,record=existsSync(join(d,'result.json'))?read(join(d,'result.json')):null;
  attempts.push({attempt:Number(n),visible:score(v?.results),heldout:score(h?.results),retainedBeforeReview:score(g?.results),finalCorpus:score(c?.results),rawReview:response?.verdict??null,effectiveReview:record?.reviewVerdict??null,validationComplete:a?.complete??null,accepted:a?.accepted.map(p=>({id:p.id,goalId:p.goalId,entryId:p.entryId,finding:p.finding,sourcePath:p.sourcePath,sha256:p.sha256}))??[],quarantined:a?.quarantined??[],findings:response?.findings??[],reviewSummary:response?.summary??null});sources.push({v:v?.results,h:h?.results,c:c?.results});
 }
 const transitions=attempts.slice(1).map((a,i)=>({from:attempts[i].attempt,to:a.attempt,visible:move(sources[i].v,sources[i+1].v),heldout:move(sources[i].h,sources[i+1].h),probes:move(sources[i].c,sources[i+1].c)}));
 const pins=read(join(root,'projects',name,'run-input-hashes.json')),mismatches=Object.entries(pins).filter(([p,h])=>sha(join(root,p))!==h).map(([p])=>p);
 projects.push({project:name,status:state.status,error:state.error??null,repairSuccess:state.repairSuccess??null,inputsUnchanged:mismatches.length===0,inputMismatches:mismatches,attempts,transitions,executions});
}
const report={generatedAt:new Date().toISOString(),projects,providerSessions:[...new Set(projects.flatMap(p=>p.executions.flatMap(e=>e.sessions)))],repairSuccesses:projects.filter(p=>p.repairSuccess).length,acceptedProbes:projects.reduce((n,p)=>n+p.attempts.reduce((m,a)=>m+a.accepted.length,0),0),quarantined:projects.reduce((n,p)=>n+p.attempts.reduce((m,a)=>m+a.quarantined.length,0),0)};
writeFileSync(join(root,'summary.json'),JSON.stringify(report,null,2)+'\n');
for(const p of projects)console.log(JSON.stringify({project:p.project,status:p.status,error:p.error,attempts:p.attempts.map(a=>({attempt:a.attempt,visible:a.visible?`${a.visible.pass}/${a.visible.total}`:null,heldout:a.heldout?`${a.heldout.pass}/${a.heldout.total}`:null,review:a.effectiveReview,accepted:a.accepted.length,quarantine:a.quarantined.length,retained:a.retainedBeforeReview?`${a.retainedBeforeReview.pass}/${a.retainedBeforeReview.total}`:null}))}));console.log(JSON.stringify({sessions:report.providerSessions.length,repairs:report.repairSuccesses,accepted:report.acceptedProbes,quarantined:report.quarantined}));
