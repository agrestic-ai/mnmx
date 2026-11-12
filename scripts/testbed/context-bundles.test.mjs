import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,writeFileSync,rmSync,readdirSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {readGoalBundle,bundleAggregate,manifest,demonstratedEntries} from './replay.mjs';
import {rig} from '../../src/testing/fixture.ts';
import {attest,acceptanceInput} from '../../src/index.ts';
const root=fileURLToPath(new URL('../../',import.meta.url));
const read=p=>JSON.parse(readFileSync(p,'utf8'));
const migration=read(join(root,'docs/testbed/context-v1/migration.json'));

test('all 23 context bundles retain contracts and inherit protected acceptance with scoped delegation',()=>{
  assert.equal(migration.projects.length,23);
  for(const project of migration.projects){
    assert.deepEqual(manifest(join(root,project.sourceBundle)),project.sourceFiles,project.project+' historical bundle changed');
    const original=read(join(root,project.sourceBundle,'goals.json'));
    const bundle=readGoalBundle(join(root,project.bundle));
    assert.deepEqual(bundle.acceptanceGoals.map(g=>g.id),project.acceptanceGoalIds);
    for(const before of original){
      const after=bundle.specs.find(g=>g.id===before.id);
      for(const [key,value] of Object.entries(before))assert.deepEqual(after[key],value,project.project+'/'+before.id+'/'+key);
    }
    const aggregate=bundleAggregate(bundle,'testbed.context.test','review');
    const {engine}=rig([...bundle.goals,aggregate]);
    const context=engine.context(aggregate.id);
    assert.equal(context.parent,bundle.contextParent);
    assert.equal(context.groups[0].adjustments.length,1);
    assert.equal(context.delegations[0].redelegate,false);
    assert.equal(context.groups[0].priorities[0].scope,bundle.contextParent);
    assert.equal(context.groups[0].original[0].goal,project.project+'.context.compatibility');
    const obligations=engine.resolve(aggregate.id).obligations;
    assert.equal(obligations.length,original.length);
    for(const o of obligations)assert.deepEqual(o.protectedBy,[project.project+'.context.charter']);
    const evidence=join(root,project.evidenceMap,'..');
    const cases=read(join(evidence,project.project==='redis'||project.project==='ripgrep'||project.project==='excalidraw'?'visible-cases.json':'acceptance-cases.json'));
    demonstratedEntries(bundle.goals,cases,[]);
    for(const g of bundle.acceptanceGoals)for(const entry of Object.keys(g.acceptance))assert.ok(cases.some(c=>c.goalId===g.id&&c.entryId===entry),g.id+'#'+entry);
  }
});

test('context bundle submits require complete attested acceptance and reject overrides [submit#protected-context]',async()=>{
  const project=migration.projects.find(p=>p.project==='mitt');
  const bundle=readGoalBundle(join(root,project.bundle));
  const aggregate={...bundleAggregate(bundle,'testbed.context.test','review'),workspace:'checkout'};
  const r=rig([...bundle.goals,aggregate]);
  const subject=await r.store.candidate('checkout',r.base,r.base,{files:{}});
  const request={goal:aggregate.id,requestId:'missing',base:r.base,change:{files:{}},actor:r.who.ana,why:'validate'};
  const failed=await r.engine.submit({...request,override:{holds:bundle.acceptanceGoals.map(g=>g.id),reason:'prioritize clarity'}});
  assert.equal(failed.kind,'reject');assert.match(failed.reasons.join(' '),/protected/);
  assert.equal(await r.store.head('checkout'),r.base);
  const inputs=bundle.acceptanceGoals.map(g=>attest(r.who.runner,{name:acceptanceInput(g.id),subject,content:{demonstrated:Object.keys(g.acceptance)}}));
  const check=await r.engine.check({...request,requestId:'complete',inputs});
  assert.equal(check.verdict,'pass');assert.ok(check.contexts[aggregate.id]);
  const passed=await r.engine.submit({...request,requestId:'complete',inputs});
  assert.equal(passed.kind,'land');assert.ok(passed.records[0].context);
});

test('refined bundles retain protected contracts and add conformance examples without removing requirements',()=>{
  for(const version of ['context-v2','context-v3','context-v4']){
    const projects=join(root,'docs/testbed',version,'projects');
    for(const project of readdirSync(projects)){
      const original=readGoalBundle(join(root,'docs/testbed/context-v1/projects',project,'bundle'));
      const refined=readGoalBundle(join(projects,project,'bundle'));
      assert.deepEqual(refined.specs.map(g=>g.id),original.specs.map(g=>g.id));
      for(const before of original.specs){
        const after=refined.specs.find(g=>g.id===before.id);
        for(const [key,value] of Object.entries(before)){
          if(key==='acceptance'){
            assert.deepEqual(Object.keys(after.acceptance),Object.keys(value));
            for(const [entry,text] of Object.entries(value))assert.ok(after.acceptance[entry].includes(text),`${version}/${project}/${before.id}#${entry}`);
          }else assert.deepEqual(after[key],value);
        }
      }
      const aggregate=bundleAggregate(refined,'testbed.context.refined','review');
      const {engine}=rig([...refined.goals,aggregate]);
      const obligations=engine.resolve(aggregate.id).obligations;
      assert.equal(obligations.length,original.acceptanceGoals.length);
      for(const obligation of obligations)assert.deepEqual(obligation.protectedBy,[project+'.context.charter']);
    }
  }
});

test('guidance declarations cannot conceal measured or uncovered goals',t=>{
  const dir=mkdtempSync(join(tmpdir(),'context-bundle-'));t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const g={id:'behavior',statement:'behavior',owner:'op:kyle',nextReview:{on:'review'},hold:{max:0},measure:{demonstrated:true},acceptance:{works:'works'},context:{}};
  writeFileSync(join(dir,'goals.json'),JSON.stringify([g]));
  writeFileSync(join(dir,'submission.json'),JSON.stringify({version:1,contextParent:'behavior',guidanceGoals:['behavior']}));
  assert.throws(()=>readGoalBundle(dir),/Guidance cannot hide/);
  writeFileSync(join(dir,'submission.json'),JSON.stringify({version:1,contextParent:'missing',guidanceGoals:[]}));
  assert.throws(()=>readGoalBundle(dir));
});
