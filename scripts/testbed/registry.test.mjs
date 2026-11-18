import test from 'node:test';
import assert from 'node:assert/strict';
import {cpSync,mkdtempSync,rmSync,readFileSync,mkdirSync,writeFileSync,existsSync,renameSync} from 'node:fs';
import {dirname,join} from 'node:path';
import {tmpdir} from 'node:os';
import {registry,selectProjects,configuration,validate,regenerate,promote,pinProject,verifyProject,publishPromotion,main,root} from './registry.mjs';
import {readGoalBundle,demonstratedEntries,manifest} from './replay.mjs';

test('canonical inventory resolves every independent suite and protects complete goal coverage',()=>{
 const projects=registry();assert.equal(projects.length,28);assert.equal(new Set(projects.map(p=>p.id)).size,28);
 for(const p of projects){
  const c=configuration(p,'/tmp/testbed-registry-unused'),bundle=readGoalBundle(c.bundle);
  const cases=c.suites.flatMap(s=>JSON.parse(readFileSync(s.cases,'utf8')));
  demonstratedEntries(bundle.goals,cases,[]);
  for(const g of bundle.acceptanceGoals)for(const entry of Object.keys(g.acceptance))assert.ok(cases.some(c=>c.goalId===g.id&&c.entryId===entry),`${p.id}: ${g.id}#${entry}`);
  assert.ok(Object.keys(manifest(c.source)).length>0);
  for(const s of c.suites){assert.ok(p.suites.every(s=>s.command.every(v=>!v.includes('/Users/'))));for(const arg of s.command)if(arg.startsWith(c.suiteRoot))assert.ok(existsSync(arg));}
 }
 assert.throws(()=>selectProjects(['typo']),/Unknown/);
 assert.throws(()=>configuration({...projects[0],suites:[{id:'bad',cases:'../escape',command:['node']}]},'/tmp/unused'),/within validation/);
});

test('canonical validation uses independent evidence and leaves generated source unchanged',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'testbed-check-'));
 try{const p=registry().find(p=>p.id==='clsx'),source=configuration(p,join(dir,'check')).source,before=manifest(source);
 const checked=await validate(p,join(dir,'check'));assert.equal(checked.status,'pass');assert.equal(checked.total,18);assert.deepEqual(manifest(source),before);
 const measurement=JSON.parse(readFileSync(join(dir,'check/attempt-0/measurement.json'),'utf8'));assert.equal(measurement.verdict,'pass');assert.ok(measurement.attestations.length>0);
 await assert.rejects(validate(p,join(dir,'check')),/already exists/);
 }finally{rmSync(dir,{recursive:true,force:true});}
});

test('task-app separates controller, static delivery, and browser evidence',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'task-app-core-'));
 try{
  const project=selectProjects(['task-app'])[0];
  assert.ok(selectProjects(['core']).some(p=>p.id===project.id));
  assert.ok(selectProjects(['browser']).some(p=>p.id===project.id));
  const checked=await validate(project,join(dir,'check'),undefined,{includeBrowser:false});
  assert.equal(checked.status,'pass');
  assert.deepEqual(checked.controller,{status:'pass',passed:18,total:18});
  assert.deepEqual(checked.staticUI,{status:'pass',passed:2,total:2});
  assert.deepEqual(checked.browser,{status:'not-run',passed:0,total:0});
 }finally{rmSync(dir,{recursive:true,force:true});}
});

test('task-app promotion rejects a delivered browser module with no interaction', {
 skip: process.env.TESTBED_BROWSER_REGRESSION!=='1',
},async()=>{
 const dir=mkdtempSync(join(tmpdir(),'task-app-dead-browser-'));
 try{
  const project=selectProjects(['task-app'])[0];
  const source=configuration(project,join(dir,'check')).source;
  const directory=join(dir,'maintained');
  cpSync(dirname(source),directory,{recursive:true});
  const original=manifest(directory);
  const candidate=join(dir,'dead-ui');
  cpSync(source,candidate,{recursive:true});
  writeFileSync(join(candidate,'browser.mjs'),'// Deliberately inert local module.\n');
  const checked=await promote(project,candidate,join(dir,'check'),{directory});
  assert.equal(checked.status,'exhausted');
  assert.deepEqual(checked.controller,{status:'pass',passed:18,total:18});
  assert.deepEqual(checked.staticUI,{status:'pass',passed:2,total:2});
  assert.deepEqual(checked.browser,{status:'fail',passed:0,total:1});
  assert.deepEqual(checked.failures,['task-app-browser-01']);
  assert.deepEqual(manifest(directory),original);
 }finally{rmSync(dir,{recursive:true,force:true});}
});

test('failed regeneration or independent validation cannot replace the tracked candidate',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'testbed-failure-'));
 try{const p=registry().find(p=>p.id==='clsx'),source=configuration(p,join(dir,'check')).source,before=manifest(source);
 await assert.rejects(regenerate(p,join(dir,'build'),[process.execPath,'-e','process.exit(2)','{request}'],{logDirectory:join(dir,'logs'),archive:false}),/Builder failed/);
 assert.deepEqual(manifest(source),before);
 const bad=join(dir,'bad');mkdirSync(bad);writeFileSync(join(bad,'index.js'),'export const clsx = () => "incorrect";');writeFileSync(join(bad,'package.json'),'{"type":"module"}');
 const result=await promote(p,bad,join(dir,'check'));assert.notEqual(result.status,'pass');assert.deepEqual(manifest(source),before);
 }finally{rmSync(dir,{recursive:true,force:true});}
});


test('regeneration pins goals, independent validation and maintained candidate',()=>{
 const dir=mkdtempSync(join(tmpdir(),'testbed-pin-'));
 try{
  for(const part of ['goals','validation','generated']){mkdirSync(join(dir,part));writeFileSync(join(dir,part,'data'),'original');}
  const pinned=pinProject(dir);assert.deepEqual(Object.keys(pinned),['goals','validation','generated']);verifyProject(dir,pinned);
  for(const part of Object.keys(pinned)){
   writeFileSync(join(dir,part,'data'),'changed');assert.throws(()=>verifyProject(dir,pinned),new RegExp('protected '+part));writeFileSync(join(dir,part,'data'),'original');
  }
 }finally{rmSync(dir,{recursive:true,force:true});}
});


test('alternate-source validation requires one explicit project and well-formed flags',async()=>{
 await assert.rejects(main(['validate','core','--source','/tmp/source']),/exactly one explicit/);
 await assert.rejects(main(['validate','clsx','mitt','--source','/tmp/source']),/exactly one explicit/);
 await assert.rejects(main(['validate','clsx','--source']),/requires a path/);
 await assert.rejects(main(['validate','clsx','--output','--source','/tmp/source']),/requires a path/);
 await assert.rejects(main(['regenerate','clsx','builder.json','--source','/tmp/source']),/only supported/);
});


test('all selection still rejects misspelled selectors',()=>{
 assert.throws(()=>selectProjects(['all','typo']),/Unknown/);
 assert.equal(selectProjects(['all','core']).length,28);
});

test('promotion publishes provenance and code together and rolls back rename failures',()=>{
 const dir=mkdtempSync(join(tmpdir(),'promotion-'));
 try{
  const project=join(dir,'project'),candidate=join(dir,'candidate');mkdirSync(join(project,'generated'),{recursive:true});mkdirSync(candidate);
  writeFileSync(join(project,'generated/code'),'old');writeFileSync(join(project,'generation.json'),'old provenance');writeFileSync(join(candidate,'code'),'new');
  let calls=0;
  assert.throws(()=>publishPromotion(project,candidate,{runId:'new'},{rename:(from,to)=>{if(++calls===2)throw Error('publish failed');renameSync(from,to);}}),/publish failed/);
  assert.equal(readFileSync(join(project,'generated/code'),'utf8'),'old');assert.equal(readFileSync(join(project,'generation.json'),'utf8'),'old provenance');
  publishPromotion(project,candidate,{runId:'new'});assert.equal(readFileSync(join(project,'generated/code'),'utf8'),'new');assert.deepEqual(JSON.parse(readFileSync(join(project,'generation.json'),'utf8')),{runId:'new'});
 }finally{rmSync(dir,{recursive:true,force:true});}
});

test('regeneration refuses output overlap before changing protected project trees',async()=>{
 const p=registry().find(p=>p.id==='clsx');
 await assert.rejects(regenerate(p,join(root,'testbed/projects/clsx/goals/new-output'),['builder','{request}']),/overlaps/);
 assert.equal(existsSync(join(root,'testbed/projects/clsx/goals/new-output')),false);
});
