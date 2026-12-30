import {readFileSync,existsSync,realpathSync} from 'node:fs';
import {resolve,join,relative,isAbsolute} from 'node:path';
import {goal,GoalGraph,Engine,MemoryStore,KeyRing,ed25519Signer,attest,acceptanceInput} from '@mnmx/engine';
import {read,hash,manifest} from './storage.mjs';
import {misnamedGoals} from '@mnmx/engine/project';
import {argv} from './process.mjs';
import {emptyScope,validateScope,assertScopeGates} from './scope.mjs';
// Files and folders a person names or writes. Say what is wrong and what to do instead of passing on a raw read error.
export function existing(path,what){
 try{return realpathSync(path);}
 catch(error){if(!['ENOENT','ENOTDIR'].includes(error.code))throw error;throw Error('Cannot find the '+what+' '+resolve(path)+'. Check the path and run the command again.');}
}
export function readSetup(path,advice,example=''){
 let text;
 try{text=readFileSync(path,'utf8');}
 catch(error){
  if(error.code==='EISDIR')throw Error(path+' is a folder, not a file. '+advice+example);
  if(!['ENOENT','ENOTDIR'].includes(error.code))throw error;
  throw Error('Cannot find '+path+'. '+advice+example);
 }
 if(!text.trim())throw Error(path+' is empty. '+advice+example);
 try{return JSON.parse(text);}
 catch(error){throw Error(path+' is not valid JSON ('+error.message+'). '+advice);}
}
// Every top-level setting that a loop or a review reads from its settings file, and those that only mnmx-harness run reads. Add new ones here, so that a name close to them is caught.
export const settingNames=['version','source','bundle','goals','goal','agents','loopCheck','maxRepairs','agentTimeoutMs','limits','budget','history','scope','outcome',
 'parent','items','queueMode','capturePolicy','verification',
 'engine','direction','localGoalIds','job','planInputTokenLimit','coverageEvery','claimPlans','dailyAttemptLimit','measurements','trackFindings','findingDecisions',
 'candidate','replayCases','smokeCheck','acceptanceReview','evidence','verifierEnv','verifierEnvKeys'];
const runNames=['checks','checkTimeoutMs','repairStrategy','repairNetworkAccess','repairChecks','reviewDispositions','reviewerProbes','scopeLedger'];
// The names that are read under "agents", and those that are read for each agent.
export const agentRoles=['builder','reviewer','orchestrator','feedbackConsumer'];
const agentNames=['type','executable','model','command','repeatToolLimit','subagents','subagentPrompt'];
const plain=name=>name.toLowerCase().replace(/[-_]/g,'');
// Also true for two neighbouring letters that are swapped.
function oneLetterApart(a,b){
 let i=0;while(i<a.length&&a[i]===b[i])i++;
 return a.slice(i+1)===b.slice(i+1)||a.slice(i)===b.slice(i+1)||a.slice(i+1)===b.slice(i)||
  a[i]===b[i+1]&&a[i+1]===b[i]&&a.slice(i+2)===b.slice(i+2);
}
const isObject=value=>value&&typeof value==='object'&&!Array.isArray(value);
// A misspelled setting would do nothing, so stop. Any other unknown name can be a person's note, and one that starts with "_" always is.
function checkNames(object,place,all,used=all,check){
 for(const name of Object.keys(object).filter(name=>!all.includes(name)&&!name.startsWith('_'))){
  const near=check&&plain(name)==='check'?[check]:[(a,b)=>a===b,oneLetterApart].flatMap(same=>used.filter(known=>same(plain(name),plain(known))));
  const meant=near.find(known=>object[known]==null);
  if(meant)throw Error(JSON.stringify(name)+place+' is not a setting. Did you mean '+JSON.stringify(meant)+'?');
 }
}
export function checkSettings(config,path,forRun=false){
 if(!config||typeof config!=='object')return config;
 const all=[...settingNames,...runNames];
 // The loop does not use "checks", so a person who writes "check" there means "loopCheck".
 checkNames(config,' in '+path,all,forRun?all:settingNames,forRun?undefined:'loopCheck');
 if(isObject(config.agents)){
  checkNames(config.agents,' under "agents" in '+path,agentRoles);
  for(const role of agentRoles)if(isObject(config.agents[role]))checkNames(config.agents[role],' for the '+JSON.stringify(role)+' agent in '+path,agentNames);
 }
 if(config.loopCheck!=null)argv(config.loopCheck,{},'"loopCheck" in '+path);
 return config;
}
export function readSettings(path){
 return checkSettings(readSetup(path,'It holds the loop settings.',' A short one that works:\n{"version": 1, "source": ".", "bundle": "goals"}'),path);
}
const exampleGoals='[{"id": "errors.helpful", "statement": "Error messages say what to do next.", "owner": "role:maintainer", "nextReview": {"on": "change"}, "critique": "Which mistake leaves a person stuck?"}]';
export function readGoals(path,settingsPath){
 const advice=misnamedGoals(path)+'The "bundle" setting in '+settingsPath+' names the folder that holds goals.json. A short goals.json that works:\n'+exampleGoals;
 const specs=readSetup(path,advice);
 if(!Array.isArray(specs)||specs.some(spec=>!spec||typeof spec!=='object'))throw Error(path+' must hold a list of goals in square brackets, with each goal in curly braces. '+advice);
 if(!specs.length)throw Error(path+' has no goals. '+advice);
 return specs;
}
export function loadGoals(bundle){
 const specs=read(join(bundle,'goals.json'));if(!Array.isArray(specs)||!specs.length)throw Error('Nonempty goals.json array required');
 const goals=specs.map(s=>goal(s));const graph=new GoalGraph(goals);
 const config=existsSync(join(bundle,'submission.json'))?read(join(bundle,'submission.json')):null;
 const guidance=new Set(config?.guidanceGoals??[]);
 if(config&&(config.version!==1||typeof config.contextParent!=='string'||!Array.isArray(config.guidanceGoals)||guidance.size!==config.guidanceGoals.length||!graph.get(config.contextParent).context))throw Error('Invalid submission context configuration');
 for(const id of guidance){const g=graph.get(id);if(g.hold||g.measure||Object.keys(g.acceptance).length)throw Error('Guidance cannot hide acceptance');}
 const acceptanceGoals=goals.filter(g=>!guidance.has(g.id));
 if(!acceptanceGoals.length||acceptanceGoals.some(g=>!Object.keys(g.acceptance).length))throw Error('Every non-guidance goal needs acceptance entries');
 if(goals.some(g=>g.id==='harness.aggregate'))throw Error('Reserved goal ID: harness.aggregate');
 return {specs,goals,acceptanceGoals,contextParent:config?.contextParent};
}
export function validateCases(goals,cases,coverage=false){
 if(!Array.isArray(cases)||!cases.length)throw Error('Nonempty case registry required');
 const ids=new Set();
 for(const c of cases){if(typeof c.id!=='string'||!c.id||ids.has(c.id))throw Error('Duplicate or absent case ID');ids.add(c.id);if(!goals.some(g=>g.id===c.goalId&&Object.hasOwn(g.acceptance,c.entryId)))throw Error('Unknown acceptance mapping: '+c.id);}
 if(coverage)for(const g of goals)for(const e of Object.keys(g.acceptance))if(!cases.some(c=>c.goalId===g.id&&c.entryId===e))throw Error('Missing registered coverage: '+g.id+'#'+e);
}
export function validateResults(cases,rows){
 if(!Array.isArray(rows)||rows.length!==cases.length)throw Error('Missing or extra check results');
 const ids=new Set();for(const r of rows){const c=cases.find(x=>x.id===r.id);if(!c||ids.has(r.id)||r.goalId!==c.goalId||r.entryId!==c.entryId)throw Error('Invalid check mapping: '+r.id);ids.add(r.id);if(!['pass','fail','inspection','unsupported','ambiguous','untested','infrastructure'].includes(r.status)||typeof r.detail!=='string')throw Error('Invalid result status/detail: '+r.id);}
}
export function normalize(input,base){
 const c=structuredClone(input);if(c.version!==1)throw Error('Expected config version 1');
 for(const k of ['bundle','source'])if(c[k]!==undefined){if(typeof c[k]!=='string')throw Error('Invalid '+k);c[k]=realpathSync(resolve(base,c[k]));}
 if(!c.bundle)throw Error('bundle required');
 if(!c.checks||typeof c.checks.root!=='string')throw Error('checks.root required');c.checks.root=realpathSync(resolve(base,c.checks.root));
 c.maxRepairs??=2;c.agentTimeoutMs??=1200000;c.checkTimeoutMs??=30000;
 c.repairStrategy??='targeted';if(!['targeted','failure-class'].includes(c.repairStrategy))throw Error('Invalid repairStrategy: expected targeted or failure-class');
 if(c.repairNetworkAccess===undefined)c.repairNetworkAccess=false;if(typeof c.repairNetworkAccess!=='boolean')throw Error('repairNetworkAccess must be boolean');
 for(const key of ['maxRepairs','agentTimeoutMs','checkTimeoutMs'])if(!Number.isSafeInteger(c[key])||c[key]<(key==='maxRepairs'?0:1))throw Error('Invalid '+key);
 if(c.reviewDispositions!==undefined && typeof c.reviewDispositions!=='boolean')throw Error('reviewDispositions must be boolean');
 if(c.reviewerProbes){
  const p=c.reviewerProbes;
  if(typeof p!=='object'||typeof p.original!=='string')throw Error('reviewerProbes.original directory required');
  p.original=realpathSync(resolve(base,p.original));p.timeoutMs??=60000;p.repetitions??=2;p.evidenceRetries??=2;
  if(!Number.isSafeInteger(p.timeoutMs)||p.timeoutMs<1||!Number.isSafeInteger(p.repetitions)||p.repetitions<2)throw Error('Probe timeout must be positive and repetitions at least two');
  if(!Number.isSafeInteger(p.evidenceRetries)||p.evidenceRetries<0)throw Error('Evidence retries must be a nonnegative integer');
 }
 const ids=new Set();const all=[];const bundle=loadGoals(c.bundle);
 for(const split of ['visible','heldout']){
  const suites=c.checks[split]??[];if(split==='visible'&&!suites.length)throw Error('Visible suites required');if(!Array.isArray(suites))throw Error('Suites must be arrays');
  c.checks[split]=suites.map(s=>{
   if(typeof s.id!=='string'||!/^[a-zA-Z0-9_-]+$/.test(s.id)||ids.has(s.id))throw Error('Unique safe suite IDs required');ids.add(s.id);
   if(typeof s.cases!=='string')throw Error('cases path required');const path=realpathSync(resolve(c.checks.root,s.cases));const rel=relative(c.checks.root,path);if(rel==='..'||rel.startsWith('../')||isAbsolute(rel))throw Error('Cases must be inside checks.root');
   argv(s.command,{});const cases=read(path);validateCases(bundle.goals,cases);all.push(...cases);return {...s,cases:rel};
  });
  if(suites.length)validateCases(bundle.acceptanceGoals,c.checks[split].flatMap(s=>read(join(c.checks.root,s.cases))),true);
 }
 validateCases(bundle.goals,all);
 if(c.scopeLedger!==undefined){
  if(!c.reviewerProbes)throw Error('scopeLedger requires reviewerProbes');
  let ledger;
  if(c.scopeLedger===true)ledger=emptyScope(c.bundle);
  else{const p=c.scopeLedger;if(!p||typeof p!=='object'||Array.isArray(p)||Object.keys(p).sort().join(',')!=='file,sha256'||typeof p.file!=='string'||!p.file||typeof p.sha256!=='string'||!/^[a-f0-9]{64}$/.test(p.sha256))throw Error('scopeLedger requires true or {file,sha256}');p.file=realpathSync(resolve(base,p.file));if(hash(readFileSync(p.file))!==p.sha256)throw Error('Scope ledger hash mismatch');ledger=read(p.file);}
  validateScope(ledger,c.bundle);const pinsPath=join(c.checks.root,'retained-probes.json');const pins=existsSync(pinsPath)?read(pinsPath):[];assertScopeGates(ledger,all,pins);
 }

 if(c.repairChecks!==undefined){
  if(!Array.isArray(c.repairChecks))throw Error('repairChecks must be an array');
  const visible=c.checks.visible.flatMap(s=>read(join(c.checks.root,s.cases))),seen=new Set();
  c.repairChecks=c.repairChecks.map(p=>{
   if(!p||typeof p!=='object'||Array.isArray(p)||Object.keys(p).some(k=>!['id','goalId','entryId','file','sha256'].includes(k))||['id','goalId','entryId','file','sha256'].some(k=>typeof p[k]!=='string'||!p[k]))throw Error('Invalid repairChecks entry');
   const registered=visible.find(v=>v.id===p.id);if(!registered||registered.goalId!==p.goalId||registered.entryId!==p.entryId||seen.has(p.id))throw Error('repairChecks requires unique matching visible case IDs');seen.add(p.id);
   if(isAbsolute(p.file))throw Error('repairChecks file must be relative to checks.root');const path=realpathSync(resolve(c.checks.root,p.file)),rel=relative(c.checks.root,path);if(rel==='..'||rel.startsWith('../')||isAbsolute(rel))throw Error('repairChecks file escapes checks.root');
   if(!/^[a-f0-9]{64}$/.test(p.sha256)||hash(readFileSync(path))!==p.sha256)throw Error('repairChecks source hash mismatch');return {...p,file:rel};
  });
 }

 // Command builders can run offline. Only add a provider to those runs when configured.
 const runtimes=['codex','pi','claude'];
 const builder=c.agents?.builder;
 if(c.agents?.orchestrator===undefined&&(runtimes.includes(builder?.type)||builder?.subagents===true)){
  c.agents.orchestrator={type:'codex'};
  if(builder.type==='codex')c.agents.orchestrator.executable=builder.executable;
 }
 for(const role of ['builder','reviewer','orchestrator']){
  if(role==='orchestrator'&&(c.agents[role]===undefined||c.agents[role]===false))continue;
  normalizeAgent(c.agents?.[role],role);
 }
 if(builder.subagents&&!c.agents.orchestrator)throw Error('agents.builder.subagents requires an orchestrator');
 return c;
}
export function normalizeAgent(a,role){
  if(!a||!['codex','pi','claude','command'].includes(a.type))throw Error('agents.'+role+' requires a codex, pi, claude or command adapter');
  if(a.repeatToolLimit !== undefined && (role !== 'reviewer' || a.type !== 'pi' || !Number.isSafeInteger(a.repeatToolLimit) || a.repeatToolLimit < 2)) throw Error('repeatToolLimit requires a Pi reviewer and an integer of at least 2');
  if(role==='builder'){
   if(a.subagents!==undefined&&typeof a.subagents!=='boolean')throw Error('agents.builder.subagents must be boolean');
   if(a.subagentPrompt!==undefined&&typeof a.subagentPrompt!=='string')throw Error('agents.builder.subagentPrompt must be a string');
  }else if(a.subagents!==undefined||a.subagentPrompt!==undefined){
   throw Error('Subagent options belong under agents.builder');
  }
  if(a.type==='command'){argv(a.command,{});if(!a.command.some(x=>x.includes('{request}')))throw Error('Command adapter requires {request}');}
  else{
   a.executable??=a.type;
   if(a.type==='codex')a.model??=role==='builder'?'gpt-6.1-terra':'gpt-6.3-astra';
   if(typeof a.executable!=='string'||!a.executable.trim()||(a.model!==undefined&&(typeof a.model!=='string'||!a.model.trim())))throw Error('Invalid '+a.type+' adapter');
  }
 return a;
}
const string={type:'string'};
export function responseSchema(kind,options={}){
 const fields={requestHash:options.requestHash?{type:'string',const:options.requestHash}:string,summary:string};
 if(kind==='coordinate')fields.nextTask={type:['string','null']};
 if(kind==='plan')fields.plan={type:'array',items:string,minItems:1};
 if(kind==='review'){fields.verdict={type:'string',enum:['pass','fail']};fields.findings={type:'array',items:{type:'object',additionalProperties:false,properties:Object.fromEntries(['goalId','entryId','requirementQuote','expected','observed','scopeJustification'].map(k=>[k,string])),required:['goalId','entryId','requirementQuote','expected','observed','scopeJustification']}};}
 if(kind==='review'&&options.failedCaseIds?.length)fields.dispositions={type:'array',items:{type:'object',additionalProperties:false,required:['caseId','compliant','reason'],properties:{caseId:{type:'string',enum:options.failedCaseIds},compliant:{type:'boolean'},reason:string}}};
 if(kind==='review'&&options.probes){const f=fields.findings.items;f.properties.classification={type:'string',enum:['explicit','ambiguous','out-of-scope']};f.properties.probe={type:['string','null']};f.required.push('classification','probe');}
 if(kind==='review'&&options.scope){const f=fields.findings.items;f.properties.scope={type:'object',additionalProperties:false,properties:{expectationId:{type:'string',pattern:'^[-A-Za-z0-9_.:]{1,160}$'},expectation:string,basis:{type:'string',enum:['requirement','probe-assumption','original-defect']},newExpectationReason:{type:['string','null']},reconsiderationReason:{type:['string','null']}},required:['expectationId','expectation','newExpectationReason','reconsiderationReason','basis']};f.required.push('scope');}
 if(kind==='review'&&options.goals!==undefined){
  if(!Array.isArray(options.goals))throw Error('Canonical review schema goals must be an array');
  const template=fields.findings.items;
  const branches=options.goals.flatMap(g=>Object.entries(g.acceptance??{}).filter(([,text])=>typeof text==='string'&&text.trim()).map(([entryId,text])=>{
   const finding=structuredClone(template);
   finding.properties.goalId={type:'string',const:g.id};finding.properties.entryId={type:'string',const:entryId};finding.properties.requirementQuote={type:'string',const:text};
   return finding;
  }));
  if(!branches.length)throw Error('Canonical review schema requires an acceptance entry');
  fields.findings.items={anyOf:branches};
 }
 return {type:'object',additionalProperties:false,properties:fields,required:Object.keys(fields)};
}
export function validateResponse(request,response,goals){
 const fields=Object.keys(responseSchema(request.kind,{failedCaseIds:request.failedCaseIds,probes:!!request.probes}).properties);
 if(!response||typeof response!=='object'||Object.keys(response).some(k=>!fields.includes(k))||response.requestHash!==request.requestHash||typeof response.summary!=='string'||!response.summary.trim())throw Error('Invalid or unbound agent response');
 if(request.kind==='coordinate'&&response.nextTask!==null&&(typeof response.nextTask!=='string'||!response.nextTask.trim()))throw Error('Expected an implementor assignment or null');
 if(request.kind==='plan'&&(!Array.isArray(response.plan)||!response.plan.length||response.plan.some(step=>typeof step!=='string'||!step.trim())))throw Error('Expected a nonempty implementation plan with nonblank steps');
 if(request.kind==='review'){
  if(!['pass','fail'].includes(response.verdict)||!Array.isArray(response.findings)||(response.verdict==='pass')!==(response.findings.length===0))throw Error('Invalid review verdict/findings');
  if(request.failedCaseIds?.length){
   const pending=new Set(request.failedCaseIds);
   if(!Array.isArray(response.dispositions))throw Error('Missing visible case dispositions');
   for(const d of response.dispositions){
    if(!d||!pending.delete(d.caseId)||typeof d.compliant!=='boolean'||typeof d.reason!=='string'||!d.reason.trim())throw Error('Invalid visible case disposition');
    const row=request.results.find(r=>r.id===d.caseId);
    if(!d.compliant&&!response.findings.some(f=>f.goalId===row.goalId&&f.entryId===row.entryId))throw Error('Noncompliant case needs a mapped finding: '+d.caseId);
   }
   if(pending.size)throw Error('Missing dispositions for '+[...pending].join(', '));
  }
  for(const f of response.findings){if(request.probes&&(!['explicit','ambiguous','out-of-scope'].includes(f.classification)||(typeof f.probe!=='string'&&f.probe!==null)))throw Error('Probe finding needs classification and probe');for(const k of ['goalId','entryId','requirementQuote','expected','observed','scopeJustification'])if(typeof f[k]!=='string'||!f[k].trim())throw Error('Finding missing '+k);const g=goals.find(g=>g.id===f.goalId);if(!g||typeof g.acceptance[f.entryId]!=='string'||!g.acceptance[f.entryId].includes(f.requirementQuote))throw Error('Finding does not cite exact acceptance text');}
 }
}
export async function measure(bundle,cases,rows,evidenceIdentity){
 const {goals,acceptanceGoals,contextParent}=loadGoals(bundle);
 const demonstrated=Object.fromEntries(acceptanceGoals.map(g=>[g.id,Object.keys(g.acceptance).filter(e=>{const mapped=cases.filter(c=>c.goalId===g.id&&c.entryId===e);return mapped.length&&mapped.every(c=>rows.find(r=>r.id===c.id)?.status==='pass');})]));
 const owner=acceptanceGoals[0].owner;
 const runner=ed25519Signer('runner:harness'),actor=ed25519Signer('agent:harness-builder'),engineKey=ed25519Signer('engine:harness'),ownerKey=ed25519Signer(owner);
 const trust=new KeyRing();for(const k of [runner,actor,engineKey,ownerKey])trust.add(k.signer.id,k.publicKey);
 const aggregate=goal({id:'harness.aggregate',statement:'All scoped acceptance entries are independently demonstrated.',owner,workspace:'main',governedBy:acceptanceGoals.map(g=>g.id),nextReview:{on:'evaluated'},...(contextParent?{context:{parent:contextParent}}:{})});
 const store=new MemoryStore(),base=store.seed('main',{'evidence.json':JSON.stringify(evidenceIdentity)}),subject=await store.candidate('main',base,base,{files:{}});
 const inputs=acceptanceGoals.map(g=>attest(runner.signer,{name:acceptanceInput(g.id),subject,content:{demonstrated:demonstrated[g.id]}}));
 const engine=new Engine({goals:[...goals,aggregate],store,signer:engineKey.signer,trust});
 const result=await engine.check({requestId:'harness:'+subject,goal:aggregate.id,base,change:{files:{}},actor:actor.signer,onBehalfOf:owner,why:'Independent checks against frozen artifact',inputs});
 return {evidenceIdentity,subject,verdict:result.verdict,blocks:result.blocks,results:result.results,demonstrated,attestations:inputs,runnerPublicKey:runner.publicKey};
}
