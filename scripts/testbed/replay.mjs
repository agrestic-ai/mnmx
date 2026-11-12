/** Durable, resumable replay artifacts and independently attested Agrestic gates. */
import {createHash} from 'node:crypto';
import {readFileSync, writeFileSync, readdirSync, mkdirSync, cpSync, existsSync, mkdtempSync} from 'node:fs';
import {resolve, join, relative} from 'node:path';
import {tmpdir} from 'node:os';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {Engine, MemoryStore, KeyRing, ed25519Signer, GoalGraph, goal, attest, acceptanceInput} from '../../src/index.ts';

export const digest = (data) => createHash('sha256').update(data).digest('hex');
const json = (path) => JSON.parse(readFileSync(path, 'utf8'));
const save = (path, value) => writeFileSync(path, JSON.stringify(value, null, 2) + '\n');
/** Guidance-only nodes are explicit; they never substitute for acceptance coverage. */
export function readGoalBundle(bundle) {
  const specs=json(join(bundle,'goals.json'));
  if(!Array.isArray(specs)||!specs.length)throw Error('Goals cannot be empty');
  const goals=specs.map(s=>goal(s));
  const graph=new GoalGraph(goals);
  const config=existsSync(join(bundle,'submission.json'))?json(join(bundle,'submission.json')):null;
  const guidance=new Set(config?.guidanceGoals??[]);
  if(config && (config.version!==1 || typeof config.contextParent!=='string' || !Array.isArray(config.guidanceGoals) || guidance.size!==config.guidanceGoals.length))throw Error('Invalid submission context configuration');
  if(config && !graph.get(config.contextParent).context)throw Error('Submission context parent must enable context');
  for(const id of guidance){const g=graph.get(id);if(g.hold||g.measure||Object.keys(g.acceptance).length)throw Error('Guidance cannot hide measured requirements: '+id);}
  const acceptanceGoals=goals.filter(g=>!guidance.has(g.id));
  if(!acceptanceGoals.length || acceptanceGoals.some(g=>!Object.keys(g.acceptance).length))throw Error('Every non-guidance goal requires acceptance entries');
  return {specs,goals,acceptanceGoals,contextParent:config?.contextParent};
}
export function bundleAggregate(bundle, id, on) {
  return goal({id,statement:'All scoped acceptance entries are independently demonstrated.',owner:'op:kyle',workspace:'main',governedBy:bundle.acceptanceGoals.map(g=>g.id),nextReview:{on},...(bundle.contextParent?{context:{parent:bundle.contextParent}}:{})});
}

export function manifest(root) {
  const files = {};
  function walk(dir) {
    for (const item of readdirSync(dir, {withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name))) {
      if (['node_modules','.git','dist','.DS_Store'].includes(item.name)) continue;
      const path = join(dir,item.name);
      if (item.isSymbolicLink()) throw new Error(`Symlink not allowed in replay input: ${path}`);
      if (item.isDirectory()) walk(path);
      else if (item.isFile()) files[relative(root,path)] = digest(readFileSync(path));
    }
  }
  walk(root);
  return files;
}
export function verify(root, expected) {
  const actual = manifest(root);
  if (JSON.stringify(actual) !== JSON.stringify(expected)) throw new Error(`Frozen input changed: ${root}`);
  return actual;
}

/** A passing case cannot conceal a missing or failed case for the same entry. */
export function demonstratedEntries(goals, cases, results) {
  const known = new Map(goals.flatMap(g=>Object.keys(g.acceptance).map(e=>[`${g.id}#${e}`,true])));
  const ids = new Set();
  for (const c of cases) {
    if (!c.id || ids.has(c.id)) throw new Error(`Duplicate or absent case ID: ${c.id}`);
    ids.add(c.id);
    if (!known.has(`${c.goalId}#${c.entryId}`)) throw new Error(`Unknown goal acceptance in case ${c.id}`);
  }
  const byId = new Map();
  for (const r of results) {
    if (!ids.has(r.id)) throw new Error(`Unregistered case ${r.id}; record extra probes separately`);
    if (byId.has(r.id)) throw new Error(`Duplicate result ${r.id}`);
    const c = cases.find(c=>c.id===r.id);
    if (r.goalId !== c.goalId || r.entryId !== c.entryId) throw new Error(`Result mapping changed: ${r.id}`);
    if (!['pass','fail','inspection','unsupported','ambiguous','untested'].includes(r.status)) throw new Error(`Invalid status: ${r.status}`);
    byId.set(r.id,r);
  }
  return Object.fromEntries(goals.map(g=>[g.id,Object.keys(g.acceptance).filter(e=>{
    const mapped = cases.filter(c=>c.goalId===g.id && c.entryId===e);
    return mapped.length > 0 && mapped.every(c=>byId.get(c.id)?.status==='pass');
  })]));
}

export async function gate(project, iteration) {
  const root = resolve(project), cycle=join(root,`iteration-${iteration}`);
  const input=join(cycle,'bundle');
  verify(input,json(join(cycle,'input-manifest.json')));
  const identity=json(join(cycle,'artifact.json'));
  if(digest(readFileSync(join(cycle,'reconstruction.tar.gz')))!==identity.sha256) throw new Error('Reconstruction archive changed');
  if(!identity.files || !Object.keys(identity.files).length) throw new Error('Frozen artifact file manifest missing');
  verify(join(cycle,'frozen'),identity.files);
  const bundle=readGoalBundle(input);
  const {goals,acceptanceGoals}=bundle;
  const suiteBytes=readFileSync(join(cycle,'acceptance-cases.json'));
  if(digest(suiteBytes)!==json(join(cycle,'suite-identity.json')).sha256) throw new Error('Frozen acceptance suite changed');
  const cases=JSON.parse(suiteBytes);
  const report=json(join(cycle,'evaluation','probe-results.json'));
  const results=Array.isArray(report)?report:report.results;
  const extraCasesPath=join(cycle,'evaluation','extra-cases.json');
  const extraResultsPath=join(cycle,'evaluation','extra-probe-results.json');
  if(existsSync(extraCasesPath)!==existsSync(extraResultsPath)) throw new Error('Supplemental cases and results must both be present');
  const extraCases=existsSync(extraCasesPath)?json(extraCasesPath):[];
  const extraResults=existsSync(extraResultsPath)?json(extraResultsPath):[];
  const demonstrated=demonstratedEntries(goals,[...cases,...extraCases],[...results,...extraResults]);
  const runner=ed25519Signer('runner:testbed-independent'), actor=ed25519Signer('agent:terra@fresh-context'), engineKey=ed25519Signer('engine:testbed'), owner=ed25519Signer('op:kyle');
  const trust=new KeyRing();
  for(const key of [runner,actor,engineKey,owner]) trust.add(key.signer.id,key.publicKey);
  const rootId=`testbed.${root.split('/').at(-1)}`;
  const aggregate=bundleAggregate(bundle,rootId,'replay-evaluated');
  const store=new MemoryStore();
  const evidenceIdentity = measurementIdentity(cycle);
  const base=store.seed('main',{'artifact.json':JSON.stringify(identity),'input-manifest.json':JSON.stringify(json(join(cycle,'input-manifest.json'))),'evidence-identity.json':JSON.stringify(evidenceIdentity)});
  const subject=await store.candidate('main',base,base,{files:{}});
  const engine=new Engine({goals:[...goals,aggregate],store,signer:engineKey.signer,trust});
  const inputs=acceptanceGoals.map(g=>attest(runner.signer,{name:acceptanceInput(g.id),subject,content:{demonstrated:demonstrated[g.id]}}));
  const preview=await engine.check({requestId:`testbed:${iteration}:${subject}`,goal:rootId,base,change:{files:{}},actor:actor.signer,onBehalfOf:'op:kyle',why:'Independent stable-case evidence for frozen Terra reconstruction',inputs});
  const output={evidenceIdentity,project:root.split('/').at(-1),iteration:Number(iteration),node:process.version,engineSourceManifest:manifest(fileURLToPath(new URL('../../src/',import.meta.url))),artifact:identity,subject,verdict:preview.verdict,...(preview.contexts?{contexts:preview.contexts}:{}),blocks:preview.blocks,results:preview.results,demonstrated,caseCounts:Object.fromEntries([...new Set(results.map(r=>r.status))].map(s=>[s,results.filter(r=>r.status===s).length])),extraCaseCounts:Object.fromEntries([...new Set(extraResults.map(r=>r.status))].map(s=>[s,extraResults.filter(r=>r.status===s).length])),supplementalEvidence:extraCases.length?{casesSha256:digest(readFileSync(extraCasesPath)),resultsSha256:digest(readFileSync(extraResultsPath))}:null,missingCases:[...cases,...extraCases].filter(c=>![...results,...extraResults].some(r=>r.id===c.id)).map(c=>c.id),evidenceSha256:digest(readFileSync(join(cycle,'evaluation','probe-results.json'))),suiteSha256:digest(readFileSync(join(cycle,'acceptance-cases.json'))),isolation:'instruction-only; batch builder context',attestations:inputs,runnerPublicKey:runner.publicKey};
  save(join(cycle,'measurement.json'),output);
  return output;
}


/** Bind a measurement to the exact local evidence and engine used to produce it. */
export function measurementIdentity(cycle) {
  const paths=['artifact.json','input-manifest.json','suite-identity.json','acceptance-cases.json','reconstruction.tar.gz','evaluation/probe-results.json','evaluation/extra-cases.json','evaluation/extra-probe-results.json'];
  return {evaluationManifest:manifest(join(cycle,'evaluation')),files:Object.fromEntries(paths.map(p=>[p,existsSync(join(cycle,p))?digest(readFileSync(join(cycle,p))):null])),engineSourceManifest:manifest(fileURLToPath(new URL('../../src/',import.meta.url))),harnessSha256:digest(readFileSync(fileURLToPath(import.meta.url)))};
}
export function verifyMeasurement(cycle, measurement) {
  if(JSON.stringify(measurement.evidenceIdentity)!==JSON.stringify(measurementIdentity(cycle))) throw new Error('Measurement is stale or lacks evidence identity; rerun gate');
  verify(join(cycle,'bundle'),json(join(cycle,'input-manifest.json')));
  const identity=json(join(cycle,'artifact.json'));
  if(!identity.files) throw new Error('Frozen artifact file manifest missing');
  verify(join(cycle,'frozen'),identity.files);
  return measurement;
}

async function main() {
  const [command,project,iteration='1',argument] = process.argv.slice(2);
  if(!project || !['prepare','freeze','gate'].includes(command)) throw new Error('Usage: node scripts/testbed/replay.mjs prepare|freeze|gate <project-directory> <iteration> [builder-output-for-freeze]');
  const root=resolve(project),cycle=join(root,`iteration-${iteration}`);
  if(command==='prepare') {
    if(existsSync(cycle)) throw new Error(`Already prepared: ${cycle}`);
    mkdirSync(cycle,{recursive:true});
    cpSync(join(root,'bundle'),join(cycle,'bundle'),{recursive:true});
    readGoalBundle(join(cycle,'bundle'));
    cpSync(join(root,'evaluator','acceptance-cases.json'),join(cycle,'acceptance-cases.json'));
    save(join(cycle,'input-manifest.json'),manifest(join(cycle,'bundle')));
    save(join(cycle,'suite-identity.json'),{sha256:digest(readFileSync(join(cycle,'acceptance-cases.json')))});
    const sandbox=mkdtempSync(join(tmpdir(),'agrestic-oss-'));
    cpSync(join(cycle,'bundle'),join(sandbox,'bundle'),{recursive:true});
    mkdirSync(join(sandbox,'output'));
    save(join(cycle,'builder-location.json'),{bundle:join(sandbox,'bundle'),output:join(sandbox,'output'),model:'gpt-6.1-terra',isolation:'instruction-only'});
    console.log(JSON.stringify({project:root,...json(join(cycle,'builder-location.json'))}));
  } else if(command==='freeze') {
    if(!argument) throw new Error('Builder output required');
    if(existsSync(join(cycle,'artifact.json'))) throw new Error('Artifact already frozen');
    verify(join(cycle,'bundle'),json(join(cycle,'input-manifest.json')));
    const location=json(join(cycle,'builder-location.json'));
    verify(location.bundle,json(join(cycle,'input-manifest.json')));
    const output=resolve(argument);
    if(!existsSync(join(output,'BUILDER-REPORT.md'))) throw new Error('Builder completion report missing');
    execFileSync('tar',['--exclude=node_modules','--exclude=.git','--exclude=dist','-czf',join(cycle,'reconstruction.tar.gz'),'-C',output,'.']);
    cpSync(join(output,'BUILDER-REPORT.md'),join(cycle,'builder-report.md'));
    save(join(cycle,'artifact.json'),{sha256:digest(readFileSync(join(cycle,'reconstruction.tar.gz'))),files:manifest(output),builderModel:'gpt-6.1-terra'});
    mkdirSync(join(cycle,'frozen'));
    execFileSync('tar',['-xzf',join(cycle,'reconstruction.tar.gz'),'-C',join(cycle,'frozen')]);
    verify(join(cycle,'frozen'),json(join(cycle,'artifact.json')).files);
    mkdirSync(join(cycle,'evaluation'));
    console.log(`Frozen ${root}`);
  } else console.log(JSON.stringify(await gate(root,iteration),null,2));
}
if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)) await main();
