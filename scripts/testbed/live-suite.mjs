/** Cohort setup, live handoff queue and comparable per-case reporting. */
import {readFileSync,writeFileSync,readdirSync,mkdirSync,cpSync,existsSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {manifest,verify,digest} from './replay.mjs';
function runManifest(root){const files={};const walk=(dir,prefix='')=>{for(const entry of readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name))){const path=join(dir,entry.name),key=prefix+entry.name;if(entry.isSymbolicLink())throw Error('Symlink in preserved run');if(entry.isDirectory())walk(path,key+'/');else files[key]=digest(readFileSync(path));}};walk(root);return files;}
const originals=fileURLToPath(new URL('../../docs/testbed/oss-20/projects/',import.meta.url));
const read=p=>JSON.parse(readFileSync(p,'utf8'));
const save=(p,v)=>writeFileSync(p,JSON.stringify(v,null,2)+'\n');
const batchB=new Set(['mri','qss','regexparam','tinydate','rosetta','templite','obj-str']);
const [command,rootArg]=process.argv.slice(2);
if(!rootArg)throw Error('Usage: live-suite.mjs prepare|run|pending|seal|report <series-directory>');
const root=resolve(rootArg);
if(command==='prepare') {
 if(existsSync(root))throw Error('Series already exists');mkdirSync(join(root,'projects'),{recursive:true});
 const projects=[];
 for(const name of readdirSync(originals).sort()) {
  const original=join(originals,name),p=join(root,'projects',name);mkdirSync(p);
  const latest=readdirSync(original).filter(x=>/^iteration-\d+$/.test(x)).sort((a,b)=>Number(b.slice(10))-Number(a.slice(10)))[0];
  const historical=join(original,latest),suiteRoot=join(p,'suite');mkdirSync(suiteRoot);
  cpSync(fileURLToPath(new URL(`../../docs/testbed/context-v1/projects/${name}/bundle/`,import.meta.url)),join(p,'requirements'),{recursive:true});
  cpSync(join(original,'evaluator/probes.mjs'),join(suiteRoot,'stable-probes.mjs'));
  cpSync(join(historical,'acceptance-cases.json'),join(suiteRoot,'stable-cases.json'));
  cpSync(join(historical,'evaluation/independent-probes.mjs'),join(suiteRoot,'extra-probes.mjs'));
  cpSync(join(historical,'evaluation/extra-cases.json'),join(suiteRoot,'extra-cases.json'));
  let extraCommand=[process.execPath,join(suiteRoot,'extra-probes.mjs'),batchB.has(name)?'{candidate}/index.js':'{candidate}'];
  if(name==='p-retry') {
   cpSync(join(historical,'evaluation/next-cycle-regression-probes.mjs'),join(suiteRoot,'null-probes.mjs'));
   writeFileSync(join(suiteRoot,'combined-probes.mjs'),"import {run} from './extra-probes.mjs';\nimport {run as nullProbe} from './null-probes.mjs';\nconsole.log(JSON.stringify([...await run(process.argv[2]),...await nullProbe(process.argv[2])],null,2));\n");
   extraCommand=[process.execPath,join(suiteRoot,'combined-probes.mjs'),'{candidate}'];
  }
  const suites=[{id:'stable',cases:join(suiteRoot,'stable-cases.json'),command:[process.execPath,join(suiteRoot,'stable-probes.mjs'),'{candidate}']},{id:'extra',cases:join(suiteRoot,'extra-cases.json'),command:extraCommand}];
  // Prove the copied adapters execute the same registered IDs on historical artifacts.
  const historicalResults=[];
  for(const s of suites) {
   const argv=s.command.map(x=>x.replaceAll('{candidate}',join(historical,'frozen')));
   const rows=JSON.parse(execFileSync(argv[0],argv.slice(1),{encoding:'utf8',timeout:10000}));
   const ids=read(s.cases).map(x=>x.id).sort();if(JSON.stringify(rows.map(x=>x.id).sort())!==JSON.stringify(ids))throw Error(`Historical adapter case mismatch ${name}/${s.id}`);
   historicalResults.push(...rows);
  }
  save(join(p,'historical-results.json'),historicalResults);
  const config={project:name,bundle:join(p,'requirements'),suiteRoot,suites,output:join(p,'run'),maxRepairs:2,timeoutMs:10000,agentTimeoutMs:1200000,models:{builder:'gpt-6.1-terra',reviewer:'gpt-6.1-sol'}};
  save(join(p,'config.json'),config);
  projects.push({name,original,historical,originalManifest:manifest(original),originalGoals:manifest(join(original,'bundle')),goals:manifest(config.bundle),requirements:manifest(config.bundle),suite:manifest(suiteRoot)});
 }
 save(join(root,'cohort.json'),{mode:'live-agents; fresh builds then feedback-assisted repairs',maxRepairs:2,projects});
 console.log(`Prepared ${projects.length} fixed-goal projects`);
} else if(command==='run') {
 const {runLiveLoop}=await import('./live-loop.mjs');const cohort=read(join(root,'cohort.json'));
 const results=await Promise.all(cohort.projects.map(async p=>{const result=await runLiveLoop(read(join(root,'projects',p.name,'config.json')));console.log(`${p.name}: ${result.status}`);return result;}));
 save(join(root,'run-results.json'),results);if(results.some(x=>x.status!=='pass'))process.exitCode=1;
} else if(command==='pending') {
 const found=[];
 for(const p of read(join(root,'cohort.json')).projects) {
  const requests=join(root,'projects',p.name,'run/requests');if(!existsSync(requests))continue;
  for(const name of readdirSync(requests)) {
   const dir=join(requests,name),path=join(dir,'request.json');if(existsSync(path)&&!existsSync(join(dir,'response.json'))) {const r=read(path);found.push({project:p.name,kind:r.kind,attempt:r.attempt,model:r.model,path});}
  }
 }
 console.log(JSON.stringify(found,null,2));
} else if(command==='seal') {
 const path=join(root,'run-manifests.json');if(existsSync(path))throw Error('Series already sealed');
 const seals={};for(const p of read(join(root,'cohort.json')).projects){const run=join(root,'projects',p.name,'run'),driver=read(join(run,'driver.json'));if(driver.status==='running')throw Error(`Still running: ${p.name}`);seals[p.name]=runManifest(run);}
 save(path,seals);console.log(`Sealed ${Object.keys(seals).length} complete run histories`);
} else if(command==='report') {
 const cohort=read(join(root,'cohort.json')),rows=[];
 const seals=existsSync(join(root,'run-manifests.json'))?read(join(root,'run-manifests.json')):null;
 for(const p of cohort.projects) {
  verify(p.original,p.originalManifest);verify(join(root,'projects',p.name,'requirements'),p.requirements);verify(join(root,'projects',p.name,'suite'),p.suite);
  const run=join(root,'projects',p.name,'run');if(seals&&JSON.stringify(runManifest(run))!==JSON.stringify(seals[p.name]))throw Error(`Preserved run changed: ${p.name}`);const driver=existsSync(join(run,'driver.json'))?read(join(run,'driver.json')):null;
  const attempts=existsSync(run)?readdirSync(run).filter(x=>/^attempt-\d+$/.test(x)).sort((a,b)=>Number(a.slice(8))-Number(b.slice(8))).map(dir=>{
    const a=join(run,dir),resultPath=join(a,'check/attempt-0/results.json');
    return {number:Number(dir.slice(8)),artifact:existsSync(join(a,'check/attempt-0/artifact.json'))?read(join(a,'check/attempt-0/artifact.json')):null,results:existsSync(resultPath)?read(resultPath):[],review:existsSync(join(run,'requests',`review-${dir.slice(8)}`,'response.json'))?read(join(run,'requests',`review-${dir.slice(8)}`,'response.json')):null};
  }):[];
  const initial=attempts[0],last=attempts.at(-1);
  const movement=(before,after)=>before.map(x=>({id:x.id,before:x.status,after:after.find(y=>y.id===x.id)?.status??'missing'}));
  const transitions=attempts.slice(1).map((a,i)=>({from:attempts[i].number,to:a.number,cases:movement(attempts[i].results,a.results)}));
  const regressions=transitions.flatMap(t=>t.cases.filter(c=>c.before==='pass'&&c.after!=='pass').map(c=>({...c,from:t.from,to:t.to})));
  const unchangedArtifact=Boolean(initial?.artifact&&last?.artifact&&JSON.stringify(initial.artifact.files)===JSON.stringify(last.artifact.files));
  const initiallyMechanicalPass=Boolean(initial?.results.length&&initial.results.every(r=>r.status==='pass'));
  rows.push({initiallyMechanicalPass,unchangedArtifactReviewCorrection:Boolean(last?.number>0&&driver?.status==='pass'&&initiallyMechanicalPass&&initial.review?.verdict==='fail'&&unchangedArtifact),acceptanceRecovery:Boolean(last?.number>0&&driver?.status==='pass'),project:p.name,status:driver?.status??'pending',attempts,transitions,regressions,repairSuccess:Boolean(last&&last.number>0&&driver?.status==='pass'&&!initiallyMechanicalPass),initialPass:Boolean(initial&&initial.results.length&&initial.results.every(r=>r.status==='pass')&&initial.review?.verdict==='pass'),historicalMovement:last?movement(read(join(root,'projects',p.name,'historical-results.json')),last.results):[],originalPreserved:true,goalsFixed:true});
 }
 const summary={integrity:seals?'sealed run histories verified':'provisional — run histories not yet sealed',projects:rows.length,accepted:rows.filter(x=>x.status==='pass').length,initialAccepted:rows.filter(x=>x.initialPass).length,initialMechanicalPass:rows.filter(x=>x.initiallyMechanicalPass).length,reviewCorrections:rows.filter(x=>x.unchangedArtifactReviewCorrection).length,acceptanceRecoveries:rows.filter(x=>x.acceptanceRecovery).length,repairSuccesses:rows.filter(x=>x.repairSuccess).length,totalAttempts:rows.reduce((n,p)=>n+p.attempts.length,0),caseRegressions:rows.reduce((n,p)=>n+p.regressions.length,0),rows};
 save(join(root,'summary.json'),summary);
 let text='# Live Terra/Sol cohort results\n\nFixed goals and registered cases; fresh initial Terra builds and independent live Sol reviews. Repairs are feedback-assisted. Every attempt is retained.\n\n| Project | Attempts | Initial cases | Final cases | Final review | Result | Repair regressions |\n| --- | --- | --- | --- | --- | --- | --- |\n';
 const counts=a=>a?`${a.results.filter(x=>x.status==='pass').length}/${a.results.length}`:'pending';
 for(const p of rows)text+=`| [${p.project}](projects/${p.project}/run/driver.json) | ${p.attempts.length} | ${counts(p.attempts[0])} | ${counts(p.attempts.at(-1))} | ${p.attempts.at(-1)?.review?.verdict??'pending'} | ${p.status} | ${p.regressions.length} |\n`;
 text+='\nRepair successes count initially failing fixed-case suites that finish accepted. Review corrections are separately counted when an initially green candidate is rejected by a reviewer and later accepted with byte-identical artifact files; these are not code repairs.\n';
 text+='\nCase counts are observations within each fixed suite, not completeness percentages. Review judgments are separate from mechanical engine verdicts. `summary.json` contains all same-ID transitions and comparisons with historical artifacts, including repaired and regressed cases. Shared-filesystem isolation is instructional; model dispatch provenance comes from the coordinator and tool runs, not cryptographic model identity.\n';
 writeFileSync(join(root,'results.md'),text);console.log(JSON.stringify({...summary,rows:undefined}));
} else throw Error('Unknown command');
