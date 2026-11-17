#!/usr/bin/env node
import {readFileSync,writeFileSync,mkdirSync,readdirSync,existsSync,realpathSync,lstatSync,cpSync,openSync,writeSync,closeSync} from 'node:fs';
import {resolve,join,relative,dirname,isAbsolute,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {spawn} from 'node:child_process';
import {hostname} from 'node:os';

import {scopeHistory,assertScopeGates} from '../../../packages/harness/src/scope.mjs';

const RETAINED_RUNNER="import {readFileSync} from 'node:fs';\nimport {createHash} from 'node:crypto';\nimport {spawnSync} from 'node:child_process';\nimport {fileURLToPath} from 'node:url';\nimport {join,resolve} from 'node:path';\nconst root=fileURLToPath(new URL('.',import.meta.url));\nconst cases=JSON.parse(readFileSync(join(root,'retained-cases.json'),'utf8'));\nconst pins=JSON.parse(readFileSync(join(root,'retained-probes.json'),'utf8'));\nconst target=resolve(process.argv[2]);const rows=[];\nfor(const c of cases){let status='infrastructure',detail='Probe was not evaluated';try{\n const p=pins.find(p=>p.id===c.id);if(!p)throw Error('Missing retained probe pin');\n const file=join(root,p.file);if(createHash('sha256').update(readFileSync(file)).digest('hex')!==p.sha256)throw Error('Retained probe bytes changed');\n const result=spawnSync(process.execPath,[file,target],{encoding:'utf8',timeout:60000,maxBuffer:8*1024*1024});\n if(result.error||result.status!==0||result.signal)throw Error('Retained probe process failure: '+JSON.stringify({error:result.error?.message,status:result.status,signal:result.signal,stderr:result.stderr?.slice(-3000)}));\n const observed=JSON.parse(result.stdout);\n if(!observed||Array.isArray(observed)||Object.keys(observed).sort().join(',')!=='detail,status'||!['pass','fail','infrastructure'].includes(observed.status)||typeof observed.detail!=='string')throw Error('Invalid retained probe result');\n status=observed.status;detail=observed.detail;if(status==='infrastructure'&&result.stderr?.trim())detail+='\\nProbe stderr: '+result.stderr.trim().slice(-3000);\n }catch(e){detail=String(e.message);}\n rows.push({id:c.id,goalId:c.goalId,entryId:c.entryId,status,detail});\n}\nconsole.log(JSON.stringify(rows));\n";
const names=['jq','ninja','memcached','kanboard','mermaid'];
const read=p=>JSON.parse(readFileSync(p,'utf8'));
const hash=x=>createHash('sha256').update(x).digest('hex');
const digest=p=>hash(readFileSync(p));
const save=(p,value)=>writeFileSync(p,JSON.stringify(value,null,2)+'\n');
const inside=(parent,p)=>{const rel=relative(parent,p);return rel===''||(!isAbsolute(rel)&&rel!=='..'&&!rel.startsWith('..'+sep));};
function files(root){
 const out={};if(!existsSync(root))return out;
 function visit(dir){for(const e of readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name))){const p=join(dir,e.name);if(e.isSymbolicLink())throw Error('Symlink input is not supported: '+p);if(e.isDirectory())visit(p);else if(e.isFile())out[relative(root,p)]=digest(p);else throw Error('Non-file input: '+p);}}
 visit(root);return out;
}
function same(actual,expected,label){if(JSON.stringify(Object.entries(actual).sort())!==JSON.stringify(Object.entries(expected).sort()))throw Error('Input identity changed: '+label);}
function bounded(root,p){const path=resolve(root,p);if(!inside(root,path))throw Error('Path escapes input root: '+p);return path;}
function protect(root,pins){for(const [path,expected] of Object.entries(pins))if(digest(bounded(root,path))!==expected)throw Error('Pinned input changed: '+path);}
function verifyPrior(prior,name){
 const project=join(prior,'projects',name);const inputPath=join(project,'run-input-hashes.json'),freezePath=join(project,'evidence/freeze.json'),runPins=join(prior,'runs',name,'pins.json');
 if(existsSync(inputPath)){
  const pins=read(inputPath);protect(prior,pins);
  for(const sub of ['goals','checks']){const prefix=`projects/${name}/${sub}/`;const expected=Object.fromEntries(Object.entries(pins).filter(([p])=>p.startsWith(prefix)).map(([p,h])=>[p.slice(prefix.length),h]));if(!Object.keys(expected).length)throw Error('Manifest lacks '+prefix);same(files(join(project,sub)),expected,prefix);}
  return {source:inputPath,sha256:digest(inputPath)};
 }
 if(existsSync(freezePath)){
  const pins=read(freezePath).files;if(!pins||typeof pins!=='object')throw Error('Invalid freeze manifest');protect(project,pins);
  for(const sub of ['goals','checks']){const prefix=sub+'/';const expected=Object.fromEntries(Object.entries(pins).filter(([p])=>p.startsWith(prefix)).map(([p,h])=>[p.slice(prefix.length),h]));if(!Object.keys(expected).length)throw Error('Freeze manifest lacks '+prefix);same(files(join(project,sub)),expected,prefix);}
  return {source:freezePath,sha256:digest(freezePath)};
 }
 if(existsSync(runPins)){const pins=read(runPins);same(files(join(project,'goals')),pins.bundle.files,'goals');same(files(join(project,'checks')),pins.checks.files,'checks');return {source:runPins,sha256:digest(runPins)};}
 return {source:null,note:'No prior input manifest available; exact copied inputs are fingerprinted by this preparation.'};
}
function sourceFile(root,path){const p=resolve(root,path);if(!existsSync(p)||!lstatSync(p).isFile()||lstatSync(p).isSymbolicLink()||!inside(realpathSync(root),realpathSync(p)))throw Error('Expected contained regular source: '+p);return realpathSync(p);}
function seedPlan(prior,name,status,external=[]){
 const project=join(prior,'projects',name),checks=join(project,'checks');
 const registryPath=join(checks,'retained-cases.json'),pinsPath=join(checks,'retained-probes.json');
 const registry=existsSync(registryPath)?read(registryPath):[],pins=existsSync(pinsPath)?read(pinsPath):[];
 if(!Array.isArray(registry)||!Array.isArray(pins)||registry.length!==pins.length)throw Error('Invalid retained registry for '+name);
 const result=[],byId=new Map(),byHash=new Map(),aliases=[];
 const goals=read(join(project,'goals/goals.json'));
 function add(row,caseRow,source,origin){
  if(!/^[A-Za-z0-9_-]+$/.test(row.priorProbeId)||!row.sha256)throw Error('Invalid retained probe identity');
  const bytes=readFileSync(source);if(hash(bytes)!==row.sha256)throw Error('Retained source hash mismatch: '+source);
  const goal=goals.find(g=>g.id===caseRow.goalId);if(!goal||!Object.hasOwn(goal.acceptance,caseRow.entryId))throw Error('Unknown retained acceptance mapping');
  if(row.finding?.requirementQuote&&!goal.acceptance[caseRow.entryId].includes(row.finding.requirementQuote))throw Error('Retained finding no longer quotes fixed goal');
  const old=byId.get(row.priorProbeId);if(old&&old.pin.sha256!==row.sha256)throw Error('Probe ID reused with different bytes: '+row.priorProbeId);
  const duplicate=old||byHash.get(row.sha256);
  if(duplicate){byId.set(row.priorProbeId,duplicate);aliases.push({probeId:row.priorProbeId,sha256:row.sha256,retainedId:duplicate.caseRow.id,origin});return;}
  const item={caseRow,pin:row,source,bytes,origin};result.push(item);byId.set(row.priorProbeId,item);byHash.set(row.sha256,item);
 }
 for(const p of pins){const c=registry.find(c=>c.id===p.id);if(!c||p.goalId!==c.goalId||p.entryId!==c.entryId)throw Error('Retained mapping mismatch');add({...p,priorProbeId:p.priorProbeId||p.id.replace(/^retained-/, '')},c,sourceFile(checks,p.file),'existing');}
 if(!Array.isArray(status.acceptedProbes))throw Error('Terminal report lacks acceptedProbes for '+name);
 for(const batch of [{run:join(prior,'runs',name),acceptedProbes:status.acceptedProbes,origin:'newly-admitted'},...external.map(e=>({...e,origin:'external-admission'}))])for(const p of batch.acceptedProbes){
  const f=p.finding;if(!f||typeof f.expected!=='string')throw Error('Admitted probe lacks finding');
  const source=sourceFile(batch.run,p.sourcePath);const id='retained-'+p.id;
  add({id,priorProbeId:p.id,goalId:p.goalId,entryId:p.entryId,file:'retained-probes/'+p.id+'.mjs',sha256:p.sha256,sourcePath:source,sourceAttempt:p.attempt,finding:f,admissionEvidence:join(dirname(source),'comparison.json'),...(batch.origin==='external-admission'?{externalRun:batch.run,externalStatusSha256:batch.statusSha256,externalValidationEvidence:batch.validationEvidence.filter(e=>e.probeId===p.id)}:{})},{id,goalId:p.goalId,entryId:p.entryId,scenario:f.expected,expected:f.expected},source,batch.origin);
 }
 return {result,aliases};
}
function interruptedEvidence(run,status){
 if(existsSync(join(run,'.lock')))throw Error('Interrupted run still has a lock: '+run);
 const failedExecutions=[];
 function visit(dir){
  if(existsSync(join(dir,'process.json'))&&existsSync(join(dir,'invocation.json'))&&!existsSync(join(dir,'exit.json'))){const p=read(join(dir,'process.json'));if(p.host!==hostname()||!Number.isSafeInteger(p.pid)||p.pid<1)throw Error('Cannot establish interrupted process liveness: '+dir);let alive=false;try{process.kill(p.pid,0);alive=true;}catch(e){if(e.code==='EPERM')alive=true;else if(e.code!=='ESRCH')throw e;}if(alive)throw Error('Interrupted run still has a recorded live process: '+p.pid);}
  if(existsSync(join(dir,'error.json'))){const records={};for(const name of ['error.json','stdout.log','stderr.log','response.json','proposal-response.json','scope-response.json','request.json','seal.json'])if(existsSync(join(dir,name)))records[name]={path:join(dir,name),sha256:digest(join(dir,name))};failedExecutions.push({execution:dir,error:read(join(dir,'error.json')),records});}
  for(const e of readdirSync(dir,{withFileTypes:true}))if(e.isDirectory()&&!['workspace','candidate','target','reference','requirements','checks','initial-source'].includes(e.name))visit(join(dir,e.name));
 }
 visit(run);
 const accepted=[];const seen=new Map();const attempts=join(run,'attempts');
 if(existsSync(attempts))for(const n of readdirSync(attempts).filter(x=>/^\d+$/.test(x)).sort((a,b)=>Number(a)-Number(b))){const d=join(attempts,n);for(const stageName of readdirSync(d).filter(x=>x==='validation'||/^evidence-validation-[1-9]\d*$/.test(x)).sort()){
  const stage=join(d,stageName),pointer=join(stage,'complete.json');if(!existsSync(pointer))continue;const c=read(pointer);if(!/^execution-\d+$/.test(c.execution))throw Error('Unsafe validation pointer');const execution=join(stage,c.execution),sealPath=join(execution,'seal.json');if(digest(sealPath)!==c.sealHash)throw Error('Interrupted admission seal changed');const actual=files(execution);delete actual['seal.json'];same(actual,read(sealPath),'interrupted admission '+execution);const result=read(join(execution,'result.json'));if(JSON.stringify(result)!==JSON.stringify(c.result)||!Array.isArray(result.accepted))throw Error('Interrupted admission pointer changed');
  for(const p of result.accepted){if(seen.has(p.id)){if(seen.get(p.id)!==p.sha256)throw Error('Conflicting interrupted admission ID');continue;}seen.set(p.id,p.sha256);accepted.push(p);}
 }}
 return {acceptedProbes:accepted,interruption:{status:'interrupted',reason:status.error??'No error detail provided',acceptanceClaimed:false,explicitOverride:true,admissionsSource:'Only sealed completed validation stages',failedExecutions}};
}
export function inspectExtraAdmissions(manifestPath,prior,output){
 if(manifestPath===undefined)return null;
 const manifest=sourceFile(dirname(resolve(manifestPath)),resolve(manifestPath)),spec=read(manifest);
 if(!spec||Array.isArray(spec)||typeof spec!=='object'||Object.keys(spec).some(n=>!names.includes(n)))throw Error('Extra admissions manifest needs known project keys');
 const runs=[],protectedRuns=[];
 for(const [name,paths] of Object.entries(spec)){
  if(!Array.isArray(paths)||paths.some(p=>typeof p!=='string'||!isAbsolute(p)))throw Error('Extra admission runs must be absolute path arrays');
  for(const path of [...new Set(paths)]){
   const run=realpathSync(path);if(inside(run,output)||inside(output,run))throw Error('Extra run and new output must be separate');
   const before=files(run),statusPath=join(run,'status.json'),status=read(statusPath);
   if(!['pass','exhausted'].includes(status.status))throw Error('Extra admission run must be terminal pass/exhausted: '+run);
   same(files(join(run,'requirements')),files(join(prior,'projects',name,'goals')),'extra admission goals '+name);
   const verified=interruptedEvidence(run,status),validationEvidence=[];
   if(!Array.isArray(status.acceptedProbes))throw Error('Extra terminal report lacks acceptedProbes');
   const identity=p=>JSON.stringify([p.id,p.sha256,p.goalId,p.entryId,p.sourcePath]);
   if(JSON.stringify(status.acceptedProbes.map(identity).sort())!==JSON.stringify(verified.acceptedProbes.map(identity).sort()))throw Error('Extra terminal admissions differ from sealed validation admissions');
   for(const probe of verified.acceptedProbes){
    const f=probe.finding,goals=read(join(run,'requirements/goals.json')),goal=goals.find(g=>g.id===probe.goalId);
    if(!f||f.classification!=='explicit'||f.goalId!==probe.goalId||f.entryId!==probe.entryId||typeof f.expected!=='string'||!f.expected.trim()||typeof f.requirementQuote!=='string'||!f.requirementQuote.trim()||typeof goal?.acceptance?.[probe.entryId]!=='string'||!goal.acceptance[probe.entryId].includes(f.requirementQuote))throw Error('Invalid extra admission goal/quote/classification');
    const source=sourceFile(run,probe.sourcePath);if(!/^[a-f0-9]{64}$/.test(probe.sha256)||digest(source)!==probe.sha256)throw Error('Extra admission source hash mismatch');
    let bound=false;
    for(const n of readdirSync(join(run,'attempts')).filter(n=>/^\d+$/.test(n))){const d=join(run,'attempts',n);for(const stageName of readdirSync(d).filter(x=>x==='validation'||/^evidence-validation-[1-9]\d*$/.test(x))){const pointer=join(d,stageName,'complete.json');if(!existsSync(pointer))continue;const c=read(pointer),execution=join(d,stageName,c.execution);if(c.result.accepted.some(p=>identity(p)===identity(probe))&&inside(execution,source)){validationEvidence.push({probeId:probe.id,pointer,pointerSha256:digest(pointer),sealSha256:c.sealHash,sourceSha256:probe.sha256});bound=true;}}}
    if(!bound)throw Error('Extra source is not contained in its sealed admission execution');
   }
   runs.push({project:name,run,status:status.status,statusSha256:digest(statusPath),acceptedProbes:verified.acceptedProbes,validationEvidence});protectedRuns.push({run,files:before});
  }
 }
 return {manifest,manifestSha256:digest(manifest),runs,protectedRuns};
}
function expectedFailures(name,split,cases){return new Set(name==='kanboard'?cases.filter(c=>c.id===`kanboard-${split}-19`).map(c=>c.id):[]);}
async function command(argv,cwd,out,timeoutMs){
 mkdirSync(out,{recursive:true});const start=new Date().toISOString();save(join(out,'invocation.json'),{argv,cwd,timeoutMs,start});
 const stdout=openSync(join(out,'stdout.log'),'wx'),stderr=openSync(join(out,'stderr.log'),'wx');const chunks=[];let timedOut=false,killTimer,spawnError;
 return await new Promise((resolveResult,reject)=>{
  const child=spawn(argv[0],argv.slice(1),{cwd,env:process.env,stdio:['ignore','pipe','pipe'],detached:process.platform!=='win32'});
  const kill=signal=>{try{if(process.platform==='win32')child.kill(signal);else process.kill(-child.pid,signal);}catch{}};
  const timer=setTimeout(()=>{timedOut=true;kill('SIGTERM');killTimer=setTimeout(()=>kill('SIGKILL'),2000);},timeoutMs);
  child.stdout.on('data',b=>{writeSync(stdout,b);chunks.push(b);});child.stderr.on('data',b=>writeSync(stderr,b));
  child.on('error',e=>{spawnError=e;});
  child.on('close',(code,signal)=>{clearTimeout(timer);clearTimeout(killTimer);try{closeSync(stdout);closeSync(stderr);}catch{}save(join(out,'execution.json'),{start,end:new Date().toISOString(),exitCode:code,signal,timedOut,...(spawnError?{error:spawnError.message}:{})});if(spawnError||code!==0||signal||timedOut)return reject(Error('Baseline process failed: '+argv.join(' ')+'; see '+out));resolveResult(Buffer.concat(chunks).toString());});
 });
}
function mapStrings(value,from,to){if(typeof value==='string')return value.replaceAll(from,to);if(Array.isArray(value))return value.map(v=>mapStrings(v,from,to));if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).map(([k,v])=>[k,mapStrings(v,from,to)]));return value;}
function validateRegistry(project,config){const goals=read(join(project,'goals/goals.json'));const all=[];for(const split of ['visible','heldout']){const cases=config.checks[split].flatMap(s=>read(bounded(join(project,'checks'),s.cases)));const pairs=new Set(cases.map(c=>c.goalId+'#'+c.entryId));for(const g of goals)for(const e of Object.keys(g.acceptance))if(!pairs.has(g.id+'#'+e))throw Error('Missing '+split+' coverage '+g.id+'#'+e);all.push(...cases);}if(new Set(all.map(c=>c.id)).size!==all.length)throw Error('Duplicate cross-suite case ID');}
export async function advance(priorPath,newPath,options={}){
 const requestedPrior=resolve(priorPath),prior=realpathSync(requestedPrior);let output=resolve(newPath),ancestor=output;while(!existsSync(ancestor))ancestor=dirname(ancestor);output=resolve(realpathSync(ancestor),relative(ancestor,output));
 if(existsSync(output))throw Error('New series output already exists; it will not be overwritten: '+output);
 if(inside(prior,output)||inside(output,prior))throw Error('New series must be separate from prior series');
 const allowed=new Set(options.allowInterrupted??[]);for(const n of allowed)if(!names.includes(n))throw Error('Unknown interrupted project '+n);
 const external=inspectExtraAdmissions(options.extraAdmissions,prior,output);const plans=[];const protectedInputs={};
 for(const name of names){const statusPath=join(prior,'runs',name,'status.json');const rawStatus=read(statusPath);let status=rawStatus,interruption=null;if(!['pass','exhausted'].includes(status.status)){if(status.status!=='interrupted'||!allowed.has(name))throw Error('Prior '+name+' is not terminal pass/exhausted: '+status.status);const recovered=interruptedEvidence(join(prior,'runs',name),status);status={...status,acceptedProbes:recovered.acceptedProbes};interruption=recovered.interruption;for(const e of interruption.failedExecutions)for(const f of Object.values(e.records))protectedInputs[relative(prior,f.path)]=f.sha256;}const verified=verifyPrior(prior,name),project=join(prior,'projects',name),config=read(join(project,'config.json'));if(config.source)throw Error('Fresh continuation cannot inherit an initial source artifact');if(!config.reviewerProbes)throw Error('Persistent-probe configuration required');if(resolve(project,config.bundle)!==join(project,'goals')||resolve(project,config.checks.root)!==join(project,'checks'))throw Error('Cohort goal/check directories must be project-local');for(const d of ['goals','checks','original','original-adapter'])for(const [f,h] of Object.entries(files(join(project,d))))protectedInputs[relative(prior,join(project,d,f))]=h;protectedInputs[relative(prior,join(project,'config.json'))]=digest(join(project,'config.json'));protectedInputs[relative(prior,statusPath)]=digest(statusPath);const seeds=seedPlan(prior,name,status,external?.runs.filter(r=>r.project===name)??[]);for(const s of seeds.result)if(inside(prior,s.source))protectedInputs[relative(prior,s.source)]=digest(s.source);let scope=null;if(config.scopeLedger){const run=join(prior,'runs',name);if(existsSync(join(run,'.lock')))throw Error('Scope source run is locked');const pin=read(join(run,'pins.json')).scope;if(!pin||digest(join(run,'scope-input.json'))!==pin.sha256)throw Error('Scope input identity changed');scope=scopeHistory(run);same(files(join(run,'requirements')),files(join(project,'goals')),'scope goals');assertScopeGates(scope,seeds.result.map(s=>s.caseRow),seeds.result.map(s=>s.pin));for(const [f,h] of Object.entries(files(run)))protectedInputs[relative(prior,join(run,f))]=h;}plans.push({name,statusPath,status,interruption,verified,config,seeds,scope});}
 for(const [p,h] of Object.entries(files(join(prior,'adapters'))))protectedInputs['adapters/'+p]=h;
 mkdirSync(output,{recursive:true});const preparation={version:1,status:'preparing',priorSeries:prior,newSeries:output,startedAt:new Date().toISOString(),projects:[],liveAgentsLaunched:false,interruptedOverrides:plans.filter(p=>p.interruption).map(p=>({project:p.name,...p.interruption}))};save(join(output,'preparation.json'),preparation);save(join(output,'prior-input-hashes.json'),protectedInputs);if(external){preparation.extraAdmissions={manifest:external.manifest,manifestSha256:external.manifestSha256,runs:external.runs.map(({acceptedProbes,...r})=>({...r,admittedProbes:acceptedProbes.map(p=>({id:p.id,sha256:p.sha256,goalId:p.goalId,entryId:p.entryId}))}))};save(join(output,'extra-admission-input-hashes.json'),external.protectedRuns);save(join(output,'preparation.json'),preparation);}
 try{
  if(existsSync(join(prior,'adapters')))cpSync(join(prior,'adapters'),join(output,'adapters'),{recursive:true});
  mkdirSync(join(output,'runtime'));const runtime=join(prior,'runtime'),refs=existsSync(runtime)?Object.entries(files(runtime)).filter(([p])=>p.endsWith('.tgz')||p.endsWith('provenance.json')).map(([p,h])=>({path:join(runtime,p),sha256:h})):[];save(join(output,'runtime/previous-runtime.json'),{priorSeries:prior,references:refs,note:'References only; no package archives or live runs copied.'});
  for(const plan of plans){const {name}=plan,source=join(prior,'projects',name),project=join(output,'projects',name);mkdirSync(join(project,'evidence'),{recursive:true});for(const d of ['goals','checks','original','original-adapter'])if(existsSync(join(source,d)))cpSync(join(source,d),join(project,d),{recursive:true});
   save(join(project,'evidence/preceding-series.json'),{priorSeries:prior,statusPath:plan.statusPath,statusSha256:digest(plan.statusPath),priorStatus:plan.status.status,...(plan.interruption?{interruption:plan.interruption}:{}),inputVerification:plan.verified,baselineEvidence:join(source,'evidence'),goalRationale:join(source,'goal-refinements.md'),goalsByteIdentical:true});
   for(const folder of ['original','original-adapter']){const ref=join(project,folder,'public-reference.json');if(existsSync(ref))save(ref,mapStrings(mapStrings(read(ref),requestedPrior,output),prior,output));}
   const checks=join(project,'checks');mkdirSync(join(checks,'retained-probes'),{recursive:true});const registry=[],pins=[];for(const s of plan.seeds.result){const file='retained-probes/'+s.pin.priorProbeId+'.mjs';writeFileSync(join(checks,file),s.bytes);registry.push(s.caseRow);pins.push({...s.pin,file});}save(join(checks,'retained-cases.json'),registry);save(join(checks,'retained-probes.json'),pins);writeFileSync(join(checks,'retained.mjs'),RETAINED_RUNNER);save(join(project,'evidence/retained-admissions.json'),{priorSeries:prior,retained:pins.length,newlyAdmitted:plan.seeds.result.filter(x=>x.origin==='newly-admitted').length,externallyAdmitted:plan.seeds.result.filter(x=>x.origin==='external-admission').length,aliases:plan.seeds.aliases});
   const config=mapStrings(mapStrings(plan.config,requestedPrior,output),prior,output);config.bundle='./goals';config.checks.root='./checks';if(plan.scope){save(join(project,'scope-ledger.json'),plan.scope);config.scopeLedger={file:'./scope-ledger.json',sha256:digest(join(project,'scope-ledger.json'))};}config.maxRepairs=2;config.reviewerProbes.evidenceRetries=2;
   const oldOriginal=resolve(source,plan.config.reviewerProbes.original);if(inside(source,oldOriginal))config.reviewerProbes.original='./'+relative(source,oldOriginal);else config.reviewerProbes.original=oldOriginal;
   config.checks.visible=config.checks.visible.filter(s=>s.id!=='retained-visible'&&s.cases!=='retained-cases.json');if(registry.length)config.checks.visible.push({id:'retained-visible',cases:'retained-cases.json',command:['{node}','{checks}/retained.mjs','{candidate}']});save(join(project,'config.json'),config);validateRegistry(project,config);same(files(join(project,'goals')),files(join(source,'goals')),'copied goals '+name);
   const protectedProject={};for(const sub of ['goals','checks','original','original-adapter'])for(const [p,h] of Object.entries(files(join(project,sub))))protectedProject[sub+'/'+p]=h;
   if(plan.scope)protectedProject['scope-ledger.json']=digest(join(project,'scope-ledger.json'));
   const suites=[];for(const split of ['visible','heldout'])for(const suite of config.checks[split]){
    if(!/^[a-zA-Z0-9_-]+$/.test(suite.id))throw Error('Unsafe suite ID');const original=resolve(project,config.reviewerProbes.original),cases=read(bounded(checks,suite.cases)),out=join(project,'evidence/baselines',split,suite.id);const argv=suite.command.map(s=>s.replaceAll('{node}',process.execPath).replaceAll('{checks}',checks).replaceAll('{candidate}',original));let rows;
    try{rows=JSON.parse(await command(argv,project,out,config.checkTimeoutMs??180000));}finally{protect(project,protectedProject);}
    if(!Array.isArray(rows)||rows.length!==cases.length||new Set(rows.map(r=>r.id)).size!==cases.length)throw Error('Missing/duplicate baseline rows');for(const row of rows){const c=cases.find(c=>c.id===row.id);if(!c||c.goalId!==row.goalId||c.entryId!==row.entryId||!['pass','fail','infrastructure'].includes(row.status)||typeof row.detail!=='string')throw Error('Invalid baseline mapping/result');}save(join(out,'results.json'),rows);
    const failures=rows.filter(r=>r.status!=='pass'),expected=expectedFailures(name,split,cases);const unexpected=failures.filter(r=>r.status!=='fail'||!expected.has(r.id)),missing=[...expected].filter(id=>!failures.some(r=>r.id===id));suites.push({split,suite:suite.id,passed:rows.length-failures.length,total:rows.length,expectedOriginalFailures:failures.filter(r=>expected.has(r.id)),unexpectedFailures:unexpected,missingExpectedFailures:missing,resultsPath:relative(project,join(out,'results.json'))});save(join(project,'evidence/baseline-summary.json'),{project:name,suites});if(unexpected.length||missing.length)throw Error('Unexpected original baseline outcome: '+name+'/'+split+'/'+suite.id);
   }
   same(files(join(project,'goals')),files(join(source,'goals')),'final goals '+name);protect(project,protectedProject);save(join(project,'evidence/freeze.json'),{files:protectedProject,note:'New original baseline verified; goal bundle unchanged from preceding series; config fingerprinted separately.'});const runPins=Object.fromEntries(Object.entries(protectedProject).map(([p,h])=>['projects/'+name+'/'+p,h]));runPins['projects/'+name+'/config.json']=digest(join(project,'config.json'));save(join(project,'run-input-hashes.json'),runPins);
   writeFileSync(join(project,'README.md'),`# ${name} continuation inputs\n\nGoals are byte-identical to ${source}/goals. Existing and newly admitted probes are retained byte-for-byte as visible checks. There are ${pins.length} retained probes. Source admissions and original baseline outcomes are in evidence/. Prior baseline and refinement history is referenced by evidence/preceding-series.json rather than copied as current evidence. No live agents have run.\n`);
   preparation.projects.push({project:name,priorStatus:plan.status.status,...(plan.interruption?{interruption:plan.interruption}:{}),goalsUnchanged:true,retained:pins.length,added:plan.seeds.result.filter(s=>s.origin!=='existing').length,externallyAdded:plan.seeds.result.filter(s=>s.origin==='external-admission').length,suites,configPath:join(project,'config.json'),configSha256:digest(join(project,'config.json')),inputManifestSha256:digest(join(project,'run-input-hashes.json'))});save(join(output,'preparation.json'),preparation);
  }
  protect(prior,protectedInputs);if(external){if(digest(external.manifest)!==external.manifestSha256)throw Error('Extra admissions manifest changed');for(const p of external.protectedRuns)same(files(p.run),p.files,'extra admission run '+p.run);preparation.extraAdmissionInputsUnchanged=true;}preparation.status='ready';preparation.finishedAt=new Date().toISOString();preparation.priorInputsUnchanged=true;save(join(output,'preparation.json'),preparation);save(join(output,'config-manifest.json'),{priorSeries:prior,projects:preparation.projects.map(({project,configPath,configSha256,inputManifestSha256})=>({project,configPath,configSha256,inputManifestSha256})),runtimeReferences:join(output,'runtime/previous-runtime.json'),adapters:files(join(output,'adapters'))});writeFileSync(join(output,'README.md'),`# Prepared continuation cohort\n\nPrepared from ${prior}. Prior run states and any explicitly allowed interruptions are recorded in preparation.json; no interrupted run is claimed accepted. Goals are unchanged, admitted probes carried forward, and new original baselines executed. See preparation.json and config-manifest.json. No live builders or reviewers have launched. Runtime packages are referenced in runtime/previous-runtime.json. Use each project config with the pinned standalone harness when ready. Do not change frozen inputs to resume a run.\n`);return preparation;
 }catch(e){preparation.status='failed';preparation.error=e.message;preparation.finishedAt=new Date().toISOString();save(join(output,'preparation.json'),preparation);throw e;}
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const args=process.argv.slice(2),allowInterrupted=[];let extraAdmissions;let valid=args.length>=2;const positional=args.slice(0,2);
 for(let i=2;i<args.length;i++){if(args[i]==='--allow-interrupted'&&args[i+1])allowInterrupted.push(...args[++i].split(','));else if(args[i]==='--extra-admissions'&&args[i+1]&&extraAdmissions===undefined)extraAdmissions=args[++i];else valid=false;}
 if(!valid){console.error('Usage: node advance.mjs PRIOR_SERIES NEW_SERIES [--allow-interrupted jq] [--extra-admissions MANIFEST]');process.exitCode=2;}else try{const result=await advance(positional[0],positional[1],{allowInterrupted,extraAdmissions});console.log(JSON.stringify({status:result.status,output:result.newSeries,interruptedOverrides:result.interruptedOverrides.map(x=>({project:x.project,status:x.status,reason:x.reason,acceptanceClaimed:false})),projects:result.projects.map(p=>({project:p.project,retained:p.retained,added:p.added,suites:p.suites.map(s=>({split:s.split,suite:s.suite,passed:s.passed,total:s.total}))}))},null,2));}catch(e){console.error(e.stack||String(e));process.exitCode=2;}
}
