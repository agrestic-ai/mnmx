import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,readdirSync,rmSync,realpathSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,relative} from 'node:path';
import {createHash} from 'node:crypto';
import {compare} from './compare.mjs';
const names=['jq','ninja','memcached','kanboard','mermaid'];
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const save=(p,v)=>{mkdirSync(join(p,'..'),{recursive:true});writeFileSync(p,JSON.stringify(v,null,2)+'\n');};
const read=p=>JSON.parse(readFileSync(p,'utf8'));
function snapshot(root){const result={};function walk(dir){for(const e of readdirSync(dir,{withFileTypes:true})){const p=join(dir,e.name);if(e.isDirectory())walk(p);else result[relative(root,p)]=sha(readFileSync(p));}}walk(root);return result;}
function fixture(t,{mutate=false,badBaseline=false}={}){
 const temp=realpathSync(mkdtempSync(join(tmpdir(),'agrestic-compare-test-')));t.after(()=>rmSync(temp,{recursive:true,force:true}));const prior=join(temp,'prior'),final=join(temp,'final'),output=join(temp,'comparison');
 for(const series of [prior,final])for(const name of names){const p=join(series,'projects',name),run=join(series,'runs',name);for(const folder of ['goals','checks','original'])mkdirSync(join(p,folder),{recursive:true});save(join(p,'goals/goals.json'),[{id:name,acceptance:{value:'Value is true'}}]);save(join(p,'original/value.json'),{ok:!(badBaseline&&name==='jq'),original:true});
 const suites={};for(const split of ['visible','heldout']){const id=`${name}-${split}${name==='kanboard'?'-19':''}`;save(join(p,'checks',`${split}-cases.json`),[{id,goalId:name,entryId:'value',scenario:'Read value',expected:'true'}]);suites[split]=[{id:split,cases:`${split}-cases.json`,command:['{node}','{checks}/check.mjs','{candidate}',split]}];}
 writeFileSync(join(p,'checks/check.mjs'),`import {readFileSync,writeFileSync} from 'node:fs';const target=process.argv[2],split=process.argv[3],v=JSON.parse(readFileSync(target+'/value.json'));const status=${JSON.stringify(name)}==='kanboard'&&v.original?'fail':v.ok?'pass':'fail';if(${mutate&&name==='jq'}&&!v.original&&split==='visible')writeFileSync(target+'/value.json',JSON.stringify({...v,ok:false}));console.log(JSON.stringify([{id:${JSON.stringify(name)}+'-'+split+${JSON.stringify(name==='kanboard'?'-19':'')},goalId:${JSON.stringify(name)},entryId:'value',status,detail:'synthetic public value'}]));\n`);
 save(join(p,'checks/retained-cases.json'),[]);save(join(p,'checks/retained-probes.json'),[]);
 writeFileSync(join(p,'checks/retained.mjs'),`import {readFileSync} from 'node:fs';import {spawnSync} from 'node:child_process';const root=new URL('.',import.meta.url),cases=JSON.parse(readFileSync(new URL('retained-cases.json',root))),pins=JSON.parse(readFileSync(new URL('retained-probes.json',root)));console.log(JSON.stringify(cases.map(c=>({...c,...JSON.parse(spawnSync(process.execPath,[new URL(pins.find(p=>p.id===c.id).file,root).pathname,process.argv[2]],{encoding:'utf8'}).stdout)}))));`);
 const config={checks:{root:'./checks',...suites},reviewerProbes:{original:'./original'},agents:{builder:{command:['DO-NOT-LAUNCH']},reviewer:{command:['DO-NOT-LAUNCH']}},checkTimeoutMs:3000};save(join(p,'config.json'),config);
 const accepted=[];if(name==='jq'&&series===final){const source=join(run,'admitted/probe.mjs');mkdirSync(join(source,'..'),{recursive:true});writeFileSync(source,`import {readFileSync} from 'node:fs';const v=JSON.parse(readFileSync(process.argv[2]+'/value.json'));console.log(JSON.stringify({status:v.ok?'pass':'fail',detail:'admitted value assertion'}));`);for(const id of ['review-one','review-alias'])accepted.push({id,goalId:name,entryId:'value',sourcePath:source,sha256:sha(readFileSync(source)),attempt:0,finding:'Value is true'});}
 save(join(run,'status.json'),{status:'exhausted',acceptedProbes:accepted});
 for(const attempt of [0,1]){const execution=join(run,'attempts',String(attempt),'freeze/execution-0000'),candidate=join(execution,'candidate');mkdirSync(candidate,{recursive:true});let ok=true;if(name==='jq')ok=series===final||attempt===1;if(name==='ninja')ok=attempt===0;save(join(candidate,'value.json'),{ok});writeFileSync(join(execution,'candidate.tar.gz'),'synthetic archive identity');const identity={files:snapshot(candidate),archiveSha256:sha(readFileSync(join(execution,'candidate.tar.gz')))},result={candidate,identity};save(join(execution,'result.json'),result);save(join(execution,'seal.json'),snapshot(execution));save(join(execution,'../complete.json'),{execution:'execution-0000',sealHash:sha(readFileSync(join(execution,'seal.json'))),result});}
 const pins={};for(const folder of ['goals','checks','original'])for(const [file,h]of Object.entries(snapshot(join(p,folder))))pins[`projects/${name}/${folder}/${file}`]=h;pins[`projects/${name}/config.json`]=sha(readFileSync(join(p,'config.json')));save(join(p,'run-input-hashes.json'),pins);
 }
 return {prior,final,output};
}
test('common corpus measures repairs and regressions, deduplicates probes and preserves every source byte',t=>{
 const f=fixture(t),prior=snapshot(f.prior),final=snapshot(f.final);const report=compare(f.final,f.output,[f.prior,f.final]);assert.equal(report.status,'complete');assert.equal(report.sourceInputsUnchanged,true);assert.deepEqual(snapshot(f.prior),prior);assert.deepEqual(snapshot(f.final),final);
 assert.deepEqual(report.summaries[0],{series:f.prior,initialAccepted:4,finalAccepted:4,initiallyFailing:1,repairedProjects:['jq'],fixedTransitions:3,regressedTransitions:2,infrastructureTransitions:0});assert.equal(report.summaries[1].initialAccepted,5);assert.equal(report.summaries[1].finalAccepted,4);
 const jq=report.projects.find(p=>p.project==='jq');assert.equal(jq.retainedProbeCount,1);assert.equal(jq.corpusCaseCount,3);assert.equal(jq.crossSeries[0].initial.fixed.length,3);assert.equal(jq.crossSeries[0].final.fixed.length,0);assert.ok(jq.versions.every(v=>v.attempts.every(a=>a.artifact.archiveSha256.length===64)));
 const kan=report.projects.find(p=>p.project==='kanboard');assert.equal(kan.baseline.qualified,true);assert.equal(kan.baseline.expectedOriginalDefects.length,2);assert.equal(kan.baseline.score.fail,2);
 assert.throws(()=>compare(f.final,f.output,[f.prior]),/already exists/);
});
test('mutating a suite target is infrastructure and cannot contaminate the next suite',t=>{
 const f=fixture(t,{mutate:true}),prior=snapshot(f.prior),final=snapshot(f.final);const report=compare(f.final,f.output,[f.prior,f.final]);const jq=report.projects.find(p=>p.project==='jq');for(const a of jq.versions[1].attempts){assert.equal(a.rows.find(r=>r.suite==='visible').status,'infrastructure');assert.equal(a.rows.find(r=>r.suite==='heldout').status,'pass');assert.equal(a.rows.find(r=>r.suite==='retained-visible').status,'pass');}assert.deepEqual(snapshot(f.prior),prior);assert.deepEqual(snapshot(f.final),final);assert.equal(jq.versions[1].finalAccepted,false);
});
test('unqualified original stops comparison and preserves raw failure evidence',t=>{
 const f=fixture(t,{badBaseline:true}),prior=snapshot(f.prior),final=snapshot(f.final);assert.throws(()=>compare(f.final,f.output,[f.prior,f.final]),/baseline does not qualify/);assert.equal(read(join(f.output,'comparison.json')).status,'failed');assert.equal(read(join(f.output,'jq/baseline/visible/visible/results.json'))[0].status,'fail');assert.deepEqual(snapshot(f.prior),prior);assert.deepEqual(snapshot(f.final),final);
});

test('project filtering isolates selected sources and rejects invalid subsets before writing evidence',t=>{
 const f=fixture(t);save(join(f.final,'runs/jq/status.json'),{status:'running'});const report=compare(f.final,f.output,[f.prior,f.final],{projects:['ninja']});assert.deepEqual(report.selectedProjects,['ninja']);assert.deepEqual(report.projects.map(p=>p.project),['ninja']);assert.equal(report.summaries[0].initialAccepted,1);assert.equal(report.summaries[0].finalAccepted,0);assert.equal(report.summaries[0].regressedTransitions,2);
 for(const projects of [[],['unknown'],['jq','jq'],'jq',null])assert.throws(()=>compare(f.final,f.output+'-invalid',[f.prior,f.final],{projects}),/nonempty, unique subset/);
});
