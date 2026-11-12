/** Bounded feedback-assisted repair driver. Inputs and prior attempts are never overwritten. */
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,readdirSync,mkdirSync,cpSync,existsSync} from 'node:fs';
import {resolve,join,relative,isAbsolute} from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync,spawn} from 'node:child_process';
import {Engine,MemoryStore,KeyRing,ed25519Signer,goal,attest,acceptanceInput} from '../../src/index.ts';
import {demonstratedEntries} from './replay.mjs';
const hash=x=>createHash('sha256').update(x).digest('hex');
const read=p=>JSON.parse(readFileSync(p,'utf8'));
const save=(p,x)=>writeFileSync(p,JSON.stringify(x,null,2)+'\n');
function manifest(root){
  const out={};
  function walk(p){for(const e of readdirSync(p,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name))){
    const f=join(p,e.name); if(e.isSymbolicLink())throw Error(`Symlink forbidden: ${f}`);
    if(e.isDirectory())walk(f);else if(e.isFile())out[relative(root,f)]=hash(readFileSync(f));
  }} walk(root);return out;
}
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function verify(p,m){if(!same(manifest(p),m))throw Error(`Pinned input changed: ${p}`);}
function command(argv,replacements){
  if(!Array.isArray(argv)||!argv.length||argv.some(x=>typeof x!=='string'))throw Error('Command must be a nonempty argv array');
  return argv.map(x=>Object.entries(replacements).reduce((s,[k,v])=>s.replaceAll(`{${k}}`,v),x));
}
async function processRun(argv,cwd,timeoutMs,log){
  let stdout='',stderr='',failure=null;
  const result=await new Promise(resolveResult=>{
    const child=spawn(argv[0],argv.slice(1),{cwd,stdio:['ignore','pipe','pipe'],detached:process.platform!=='win32'});
    const kill=()=>{try{if(process.platform!=='win32')process.kill(-child.pid,'SIGKILL');else child.kill('SIGKILL');}catch{}};
    const timer=setTimeout(()=>{failure='timeout';kill();},timeoutMs);
    const consume=(kind,chunk)=>{if(kind==='stdout')stdout+=chunk;else stderr+=chunk;if(Buffer.byteLength(stdout)+Buffer.byteLength(stderr)>8*1024*1024){failure='maxBuffer';kill();}};
    child.stdout.on('data',x=>consume('stdout',x));child.stderr.on('data',x=>consume('stderr',x));
    child.on('error',e=>{failure=e.message;});
    child.on('close',(code,signal)=>{clearTimeout(timer);resolveResult({argv,code,signal,error:failure});});
  });
  writeFileSync(log+'.stdout',stdout);writeFileSync(log+'.stderr',stderr);save(log+'.status.json',result);
  if(result.error||result.code!==0)throw Error(`Process failed (${result.error??result.code}): ${argv[0]}; see ${log}.status.json`);
  return stdout;
}
function pathsOverlap(a,b){return a===b||a.startsWith(b+'/')||b.startsWith(a+'/');}
export async function runLoop(config){
  const c=structuredClone(config);
  for(const k of ['source','bundle','suiteRoot','output'])if(typeof c[k]!=='string'||!isAbsolute(c[k]))throw Error(`${k} must be absolute`);
  for(const k of ['source','bundle','suiteRoot','output'])c[k]=resolve(c[k]);
  if(existsSync(c.output))throw Error(`Output already exists: ${c.output}`);
  if(!Number.isInteger(c.maxRepairs)||c.maxRepairs<0||!Number.isInteger(c.timeoutMs)||c.timeoutMs<1)throw Error('Invalid repair budget or timeoutMs');
  if(!Array.isArray(c.suites)||!c.suites.length)throw Error('At least one suite required');
  if(!c.builder||Boolean(c.builder.command)===Boolean(c.builder.handoff))throw Error('Exactly one builder mode required');
  if(c.builder.command&&!c.builder.command.some(x=>x.includes('{request}')))throw Error('Builder command requires {request}');
  if(c.builder.handoff&&(!Number.isInteger(c.builder.timeoutMs)||c.builder.timeoutMs<1))throw Error('Handoff requires bounded timeoutMs');
  for(const p of [c.source,c.bundle,c.suiteRoot])if(pathsOverlap(c.output,p))throw Error('Output must be separate from inputs');
  const specs=read(join(c.bundle,'goals.json'));if(!Array.isArray(specs)||!specs.length)throw Error('Goals cannot be empty');
  const goals=specs.map(s=>goal(s));
  const suiteIds=new Set();
  const suites=c.suites.map(s=>{
    if(!s.id||!/^[a-zA-Z0-9_-]+$/.test(s.id)||suiteIds.has(s.id))throw Error('Suite IDs must be unique safe filenames');suiteIds.add(s.id);
    if(typeof s.cases!=='string'||!isAbsolute(s.cases)||!resolve(s.cases).startsWith(c.suiteRoot+'/'))throw Error('Case specs must be inside suiteRoot');
    command(s.command,{}); const cases=read(s.cases);if(!Array.isArray(cases)||!cases.length)throw Error(`Empty suite ${s.id}`);
    return {...s,cases};
  });
  const cases=suites.flatMap(s=>s.cases);demonstratedEntries(goals,cases,[]);
  if(goals.some(g=>!Object.keys(g.acceptance).length||Object.keys(g.acceptance).some(e=>!cases.some(x=>x.goalId===g.id&&x.entryId===e))))throw Error('Every goal requires acceptance entries and complete registered coverage');
  const pinned={configSha256:hash(JSON.stringify(c)),source:manifest(c.source),requirements:manifest(c.bundle),probes:manifest(c.suiteRoot),engine:manifest(fileURLToPath(new URL('../../src/',import.meta.url))),harness:hash(readFileSync(fileURLToPath(import.meta.url))),replay:hash(readFileSync(fileURLToPath(new URL('./replay.mjs',import.meta.url))))};
  const verifyInputs=()=>{verify(c.source,pinned.source);verify(c.bundle,pinned.requirements);verify(c.suiteRoot,pinned.probes);verify(fileURLToPath(new URL('../../src/',import.meta.url)),pinned.engine);if(hash(readFileSync(fileURLToPath(import.meta.url)))!==pinned.harness||hash(readFileSync(fileURLToPath(new URL('./replay.mjs',import.meta.url))))!==pinned.replay)throw Error('Harness changed');};
  mkdirSync(c.output,{recursive:true});save(join(c.output,'config.json'),c);save(join(c.output,'pinned-inputs.json'),pinned);
  cpSync(c.bundle,join(c.output,'requirements'),{recursive:true});cpSync(c.suiteRoot,join(c.output,'probes'),{recursive:true});
  const sealedAttempts=new Map();
  const verifySealed=()=>{for(const [path,m] of sealedAttempts)verify(path,m);verifyInputs();verify(join(c.output,'requirements'),pinned.requirements);verify(join(c.output,'probes'),pinned.probes);};
  mkdirSync(join(c.output,'work'));let workspace=join(c.output,'work','initial');cpSync(c.source,workspace,{recursive:true});
  const summary={status:'running',mode:'feedback-assisted',maxRepairs:c.maxRepairs,attempts:[],source:c.source,output:c.output};
  save(join(c.output,'driver.json'),summary);
  try{
    for(let n=0;n<=c.maxRepairs;n++){
      verifySealed();const dir=join(c.output,`attempt-${n}`);mkdirSync(dir);
      const candidate=join(dir,'candidate');cpSync(workspace,candidate,{recursive:true});const files=manifest(candidate);
      execFileSync('tar',['-czf',join(dir,'candidate.tar.gz'),'-C',candidate,'.'],{timeout:c.timeoutMs});
      const identity={files,sha256:hash(readFileSync(join(dir,'candidate.tar.gz')))};save(join(dir,'artifact.json'),identity);
      const frozen=()=>{verifySealed();verify(candidate,files);if(!same(read(join(dir,'artifact.json')),identity)||hash(readFileSync(join(dir,'candidate.tar.gz')))!==identity.sha256)throw Error('Frozen artifact changed');};
      const probeCandidate=join(dir,'probe-candidate');cpSync(candidate,probeCandidate,{recursive:true});
      const results=[];
      for(const s of suites){
        frozen();verify(probeCandidate,files);let rows;
        try{rows=JSON.parse(await processRun(command(s.command,{candidate:probeCandidate}),dir,c.timeoutMs,join(dir,`probe-${s.id}`)));}finally{frozen();verify(probeCandidate,files);}
        if(!Array.isArray(rows))throw Error(`Malformed result from ${s.id}`);
        if(rows.some(r=>r.status==='infrastructure')){save(join(dir,'results.json'),[...results,...rows]);save(join(dir,'execution.json'),{status:'infrastructure',suite:s.id,issues:rows.filter(r=>r.status==='infrastructure')});frozen();sealedAttempts.set(dir,manifest(dir));summary.status='infrastructure';summary.infrastructureAttempt={attempt:n,directory:dir};verifySealed();save(join(c.output,'driver.json'),summary);return summary;}
        demonstratedEntries(goals,s.cases,rows);
        if(rows.length!==s.cases.length||s.cases.some(x=>!rows.some(r=>r.id===x.id)))throw Error(`Omitted results from ${s.id}`);
        results.push(...rows);
      }
      const demonstrated=demonstratedEntries(goals,cases,results);save(join(dir,'results.json'),results);
      frozen();
      const runner=ed25519Signer('runner:testbed-loop-independent'),actor=ed25519Signer('agent:feedback-builder'),engineKey=ed25519Signer('engine:testbed-loop'),owner=ed25519Signer('op:kyle');
      const trust=new KeyRing();for(const key of [runner,actor,engineKey,owner])trust.add(key.signer.id,key.publicKey);
      const rootId='testbed.loop.aggregate';if(goals.some(g=>g.id===rootId))throw Error('Reserved aggregate goal ID');
      const aggregate=goal({id:rootId,statement:'All scoped acceptance entries are independently demonstrated.',owner:'op:kyle',workspace:'main',governedBy:goals.map(g=>g.id),nextReview:{on:'loop-evaluated'}});
      const evidenceIdentity={configSha256:pinned.configSha256,suiteCommands:suites.map(s=>({id:s.id,cases:s.cases,command:s.command})),artifact:identity,requirements:pinned.requirements,probes:pinned.probes,resultsSha256:hash(readFileSync(join(dir,'results.json'))),engine:pinned.engine,harnessSha256:pinned.harness,replaySha256:pinned.replay};
      const store=new MemoryStore(),base=store.seed('main',{'evidence.json':JSON.stringify(evidenceIdentity)}),subject=await store.candidate('main',base,base,{files:{}});
      const inputs=goals.map(g=>attest(runner.signer,{name:acceptanceInput(g.id),subject,content:{demonstrated:demonstrated[g.id]}}));
      const engine=new Engine({goals:[...goals,aggregate],store,signer:engineKey.signer,trust});
      const check=await engine.check({requestId:`loop:${n}:${subject}`,goal:rootId,base,change:{files:{}},actor:actor.signer,onBehalfOf:'op:kyle',why:'Independent probes on immutable feedback-assisted candidate',inputs});
      frozen();
      const measurement={evidenceIdentity,subject,verdict:check.verdict,blocks:check.blocks,results:check.results,demonstrated,attestations:inputs,runnerPublicKey:runner.publicKey,node:process.version};save(join(dir,'measurement.json'),measurement);
      const passed=check.verdict==='pass'&&results.every(r=>r.status==='pass');
      summary.attempts.push({attempt:n,verdict:check.verdict,passed,directory:dir});save(join(c.output,'driver.json'),summary);
      if(passed){sealedAttempts.set(dir,manifest(dir));summary.status='pass';break;}
      const failed=cases.filter(x=>results.find(r=>r.id===x.id)?.status!=='pass').map(x=>({...x,goal:specs.find(g=>g.id===x.goalId),observed:results.find(r=>r.id===x.id)}));
      const feedback={attempt:n,failedCaseIds:failed.map(x=>x.id),failed,engine:{verdict:check.verdict,blocks:check.blocks},rerun:'All registered suites will be rerun in fresh processes; all acceptance cases must pass.'};save(join(dir,'feedback.json'),feedback);
      sealedAttempts.set(dir,manifest(dir));
      if(n===c.maxRepairs){summary.status='exhausted';break;}
      workspace=join(c.output,'work',`repair-${n+1}`);cpSync(candidate,workspace,{recursive:true});
      const handoff=join(c.output,`handoff-${n+1}`);mkdirSync(handoff);
      const request={attempt:n+1,workspace,bundle:join(c.output,'requirements'),feedbackPath:join(dir,'feedback.json'),feedback,instructions:'Repair ONLY request.workspace using unchanged requirements. Read each failed case, goal statement, acceptance entry, scenario, expected result and observed detail below. Do not edit requirements, probes, prior artifacts, harness or source. Full suites will rerun. Write response.json beside this request with {"requestHash": request.requestHash} only after edits finish.'};
      request.requestHash=hash(JSON.stringify(request));const requestPath=join(handoff,'request.json');save(requestPath,request);
      writeFileSync(join(handoff,'REQUEST.md'),`# Repair attempt ${n+1}\n\n${request.instructions}\n\nWorkspace: ${workspace}\n\n${JSON.stringify(feedback,null,2)}\n`);
      frozen();const requestBytes=readFileSync(requestPath);let builderError;
      try{
        if(c.builder.command)await processRun(command(c.builder.command,{request:requestPath}),handoff,c.timeoutMs,join(handoff,'builder'));
        else{const end=Date.now()+c.builder.timeoutMs;while(!existsSync(join(handoff,'response.json'))){if(Date.now()>=end)throw Error('Builder handoff timeout');await new Promise(r=>setTimeout(r,Math.min(200,end-Date.now())));}}
        if(!existsSync(join(handoff,'response.json'))||read(join(handoff,'response.json')).requestHash!==request.requestHash)throw Error('Missing or mismatched builder response');
      }catch(e){builderError=e;}finally{frozen();if(!readFileSync(requestPath).equals(requestBytes))throw Error('Builder request changed');}
      if(builderError)throw builderError;
    }
    verifySealed();save(join(c.output,'driver.json'),summary);return summary;
  }catch(error){summary.status='error';summary.error=error.stack??String(error);try{verifyInputs();}catch(e){summary.integrityError=e.message;}save(join(c.output,'driver.json'),summary);return summary;}
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  try{if(process.argv.length!==3)throw Error('Usage: node scripts/testbed/loop.mjs config.json');const result=await runLoop(read(resolve(process.argv[2])));console.log(JSON.stringify(result,null,2));if(result.status!=='pass')process.exitCode=1;}catch(e){console.error(e.stack);process.exitCode=1;}
}
