/** Pinned-original compatibility cohort. Held-out checks execute only after every live repair ends. */
import {readFileSync,writeFileSync,readdirSync,mkdirSync,cpSync,existsSync} from 'node:fs';
import {resolve,join,basename} from 'node:path';
import {fileURLToPath} from 'node:url';
import {manifest,verify,digest,demonstratedEntries} from './replay.mjs';
import {goal} from '../../src/index.ts';
import {runLiveLoop} from './live-loop.mjs';
import {runLoop} from './loop.mjs';
const read=p=>JSON.parse(readFileSync(p,'utf8'));
const save=(p,v)=>writeFileSync(p,JSON.stringify(v,null,2)+'\n',{flag:'wx'});
const names=['redis','ripgrep','excalidraw'];
const root=fileURLToPath(new URL('../../docs/testbed/large-3/',import.meta.url));
function tree(root){const out={};function walk(dir,prefix=''){for(const e of readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name))){const path=join(dir,e.name),key=prefix+e.name;if(e.isSymbolicLink())throw Error('Symlink forbidden');if(e.isDirectory())walk(path,key+'/');else out[key]=digest(readFileSync(path));}}walk(root);return out;}
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function frozen(cohort,series,active=false){for(const p of cohort.projects){if(!same(tree(p.projectRoot),p.originalInputs))throw Error('Frozen project inputs changed: '+p.name);verify(p.bundle,p.requirements);if(!same(tree(p.evaluator),p.evidence))throw Error('Frozen evaluator changed: '+p.name);}for(const [path,h] of Object.entries(cohort.driverSources)){const archived=join(series,'driver-source',basename(path));if(digest(readFileSync(archived))!==h)throw Error('Archived driver source changed: '+path);if(active&&digest(readFileSync(path))!==h)throw Error('Active driver source changed: '+path);}}
function suite(p,split){return {id:split,cases:join(p.evaluator,split+'-cases.json'),command:[process.execPath,join(p.evaluator,split+'.mjs'),'{candidate}']};}
export async function main(command,series){
 if(command==='prepare'){
  if(existsSync(series))throw Error('Series exists');
  const projects=names.map(name=>{
   const p={name,projectRoot:join(root,'projects',name),bundle:join(root,'../context-v1/projects',name,'bundle'),evaluator:join(root,'projects',name,'evaluator')};
   const goals=read(join(p.bundle,'goals.json')).map(s=>goal(s));
   const ids=new Set();for(const split of ['visible','heldout']){const cases=read(suite(p,split).cases);demonstratedEntries(goals,cases,[]);for(const c of cases){if(ids.has(c.id))throw Error('Duplicate split ID');ids.add(c.id);}for(const g of goals)for(const entryId of Object.keys(g.acceptance))if(!cases.some(c=>c.goalId===g.id&&c.entryId===entryId))throw Error('Missing '+split+' coverage '+name+'/'+entryId);}
   for(const split of ['visible','heldout']){const baseline=read(join(p.evaluator,`baseline-${split}.json`));const cases=read(suite(p,split).cases);if(!Array.isArray(baseline)||baseline.length!==cases.length||baseline.some(r=>r.status!=='pass')||cases.some(c=>!baseline.some(r=>r.id===c.id)))throw Error('Original baseline not complete and green: '+name+'/'+split);}
   return {...p,originalInputs:tree(p.projectRoot),requirements:manifest(p.bundle),evidence:tree(p.evaluator)};
  });
  mkdirSync(series,{recursive:true});mkdirSync(join(series,'driver-source'));
  const driverSources={};for(const name of ['large-suite.mjs','large-preflight.mjs','handoff-response.mjs','live-loop.mjs','loop.mjs','replay.mjs']){const path=fileURLToPath(new URL(name,import.meta.url));driverSources[path]=digest(readFileSync(path));cpSync(path,join(series,'driver-source',name));}
  for(const p of projects){const dir=join(series,p.name);mkdirSync(dir);const visible=join(dir,'visible');mkdirSync(visible); // Only disclosed probes enter live loop; heldout stays evaluator-only.
   for(const file of readdirSync(p.evaluator)){if(file.startsWith('visible')||file==='shared.mjs')cpSync(join(p.evaluator,file),join(visible,file),{recursive:true});}
   const s=suite({...p,evaluator:visible},'visible');
   save(join(dir,'config.json'),{project:p.name,bundle:p.bundle,suiteRoot:visible,suites:[s],output:join(dir,'run'),maxRepairs:2,timeoutMs:180000,agentTimeoutMs:3600000,requireScopeGrounding:true,maxResponseCorrections:2,preflight:[process.execPath,fileURLToPath(new URL('./large-preflight.mjs',import.meta.url)),...(p.name==='excalidraw'?['--browser']:p.name==='redis'?['--redis']:[])]});
  }
  save(join(series,'cohort.json'),{created:new Date().toISOString(),mode:'three pinned-original compatibility slices; fresh goals-only builds then visible-feedback repairs',heldoutPolicy:'Run all heldout checks only after all live loops terminate. Never pass heldout failures to builders or live reviewers. Shared filesystem instruction isolation.',projects,driverSources});
  return {prepared:projects.length};
 }
 const cohort=read(join(series,'cohort.json'));frozen(cohort,series,command==='run');
 if(command==='run'){
  const results=await Promise.all(cohort.projects.map(p=>runLiveLoop(read(join(series,p.name,'config.json')))));frozen(cohort,series,command==='run');save(join(series,'live-results.json'),results);return results.map(r=>({project:r.project,status:r.status,error:r.error}));
 }
 if(command==='pending'){
  return cohort.projects.flatMap(p=>{const dir=join(series,p.name,'run/requests');if(!existsSync(dir))return [];return readdirSync(dir).filter(n=>{const d=join(dir,n);let revision=0;while(existsSync(join(d,`validation-${revision}.json`)))revision++;return !existsSync(join(d,revision?`response-${revision}.json`:'response.json'));}).map(n=>({project:p.name,path:join(dir,n,'request.json'),...read(join(dir,n,'request.json'))}));});
 }
 if(command==='heldout'){
  for(const p of cohort.projects)if(read(join(series,p.name,'run/driver.json')).status==='running')throw Error('Live loops must all terminate before heldout evaluation');
  for(const p of cohort.projects){const run=join(series,p.name,'run'),driver=read(join(run,'driver.json'));for(const a of driver.attempts){const output=join(series,p.name,`heldout-${a.attempt}`);if(existsSync(output)){if(!['pass','exhausted'].includes(read(join(output,'driver.json')).status))throw Error('Incomplete heldout output requires investigation');continue;}
   const r=await runLoop({source:join(a.directory,'check/attempt-0/candidate'),bundle:p.bundle,suiteRoot:p.evaluator,suites:[suite(p,'heldout')],output,maxRepairs:0,timeoutMs:180000,builder:{handoff:true,timeoutMs:1000}});if(!['pass','exhausted'].includes(r.status))throw Error(r.error??`Heldout execution ${r.status}; no repair feedback generated`);frozen(cohort,series,command==='run');
  }}return {heldout:'complete'};
 }
 if(command==='seal'){
  const seals={};for(const p of cohort.projects){if(read(join(series,p.name,'run/driver.json')).status==='running')throw Error('Still running');seals[p.name]=tree(join(series,p.name));}save(join(series,'seals.json'),seals);return {sealed:cohort.projects.length};
 }
 if(command==='report'){
  const seals=read(join(series,'seals.json')),projects=[];
  for(const p of cohort.projects){if(!same(seals[p.name],tree(join(series,p.name))))throw Error('Preserved history changed '+p.name);
   const driver=read(join(series,p.name,'run/driver.json'));const attempts=driver.attempts.map(a=>({...a,visible:read(join(a.directory,'check/attempt-0/results.json')),heldout:read(join(series,p.name,`heldout-${a.attempt}/attempt-0/results.json`))}));
   const transitions=attempts.slice(1).map((a,i)=>({from:i,to:a.attempt,...Object.fromEntries(['visible','heldout'].map(split=>[split,a[split].map(r=>({id:r.id,before:attempts[i][split].find(x=>x.id===r.id)?.status,after:r.status}))]))}));
   const all=(a,split)=>Boolean(a?.[split]?.length)&&a[split].every(r=>r.status==='pass');const first=attempts[0],last=attempts.at(-1);
   projects.push({project:p.name,status:driver.status,error:driver.error,infrastructureAttempt:driver.infrastructureAttempt??null,protocolCorrections:driver.protocolCorrections??[],reviewRecovery:first?.reviewVerdict==='fail'&&last?.reviewVerdict==='pass',attempts,transitions,visibleRepairSuccess:!all(first,'visible')&&all(last,'visible'),heldoutRecovery:!all(first,'heldout')&&all(last,'heldout'),finalBothPass:all(last,'visible')&&all(last,'heldout')&&last.reviewVerdict==='pass',regressions:Object.fromEntries(['visible','heldout'].map(split=>[split,transitions.flatMap(t=>t[split].filter(r=>r.before==='pass'&&r.after!=='pass').map(r=>({...r,from:t.from,to:t.to})))]))});
  }
  const summary={goalsFixed:true,historiesVerified:true,heldoutPolicy:cohort.heldoutPolicy,totalAttempts:projects.reduce((n,p)=>n+p.attempts.length,0),visibleRepairSuccesses:projects.filter(p=>p.visibleRepairSuccess).length,reviewRecoveries:projects.filter(p=>p.reviewRecovery).length,protocolCorrections:projects.reduce((n,p)=>n+p.protocolCorrections.length,0),infrastructureStops:projects.filter(p=>p.status==='infrastructure').length,heldoutRecoveries:projects.filter(p=>p.heldoutRecovery).length,finalBothPass:projects.filter(p=>p.finalBothPass).length,regressions:Object.fromEntries(['visible','heldout'].map(s=>[s,projects.reduce((n,p)=>n+p.regressions[s].length,0)])),projects};
  // Derived reports are replaceable; evidence and histories are not.
  writeFileSync(join(series,'summary.json'),JSON.stringify(summary,null,2)+'\n');
  const count=(rows=[])=>`${rows.filter(r=>r.status==='pass').length}/${rows.length}`;
  let md='# Pinned-original compatibility cohort results\n\nFresh live Terra builds; at most two visible-feedback repairs; independent scope-grounded Sol reviews. Goals and all cases fixed before building. Held-out cases ran after every live repair ended and never entered repair feedback.\n\n| Project | Attempts | Visible first → final | Held-out first → final | Final Sol | Visible repair | Regressions visible / heldout |\n| --- | --- | --- | --- | --- | --- | --- |\n';
  for(const p of projects){const a=p.attempts[0],b=p.attempts.at(-1);md+=`| ${p.project} | ${p.attempts.length} | ${count(a?.visible)} → ${count(b?.visible)} | ${count(a?.heldout)} → ${count(b?.heldout)} | ${b?.reviewVerdict??p.error??'unavailable'} | ${p.visibleRepairSuccess} | ${p.regressions.visible.length} / ${p.regressions.heldout.length} |\n`;}
  md+='\nThese are bounded compatibility slices tested against pinned originals, not full upstream recreations. Finite checks do not establish completeness. Initial builds receive goals only; repairs are coached with visible failures and scoped review evidence. Heldout recovery measures generalization, not a repair trained on heldout failures. Filesystem isolation is instructional. Model identity is backed by coordinator tool dispatch records, not response JSON alone. See summary.json for each case and transition, cohort.json for frozen input hashes, and dispatch-journal.json for live agent provenance.\n';
  writeFileSync(join(series,'results.md'),md);return {...summary,projects:undefined};
 }
 throw Error('Unknown command');
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){try{console.log(JSON.stringify(await main(process.argv[2],resolve(process.argv[3]??join(root,'series-1'))),null,2));}catch(e){console.error(e.stack);process.exitCode=1;}}
