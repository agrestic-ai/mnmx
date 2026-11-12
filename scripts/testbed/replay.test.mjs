import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {demonstratedEntries,manifest,verify,verifyMeasurement} from './replay.mjs';
const goals=[{id:'events',acceptance:{delivery:'Deliver events',removal:'Remove listeners'}}];
const cases=[{id:'C01',goalId:'events',entryId:'delivery'},{id:'C02',goalId:'events',entryId:'delivery'},{id:'C03',goalId:'events',entryId:'removal'}];
const results=cases.map(c=>({...c,status:'pass'}));
test('one passing probe cannot hide failed or missing coverage for the same entry',()=>{
  assert.deepEqual(demonstratedEntries(goals,cases,results),{events:['delivery','removal']});
  assert.deepEqual(demonstratedEntries(goals,cases,[results[0],{...results[1],status:'fail'},results[2]]),{events:['removal']});
  assert.deepEqual(demonstratedEntries(goals,cases,[results[0],results[2]]),{events:['removal']});
  for(const status of ['inspection','unsupported','ambiguous','untested']) assert.deepEqual(demonstratedEntries(goals,cases,[results[0],{...results[1],status},results[2]]),{events:['removal']});
});
test('unmapped requirements stay undemonstrated; changed mappings and duplicate evidence are rejected',()=>{
  assert.deepEqual(demonstratedEntries(goals,cases.slice(0,2),results.slice(0,2)),{events:['delivery']});
  assert.throws(()=>demonstratedEntries(goals,cases,[...results,results[0]]),/Duplicate result/);
  assert.throws(()=>demonstratedEntries(goals,[...cases,cases[0]],results),/Duplicate or absent/);
  assert.throws(()=>demonstratedEntries(goals,cases,[{...results[0],entryId:'removal'}]),/mapping changed/);
  assert.throws(()=>demonstratedEntries(goals,cases,[{...results[0],id:'EXTRA'}]),/Unregistered/);
});
test('frozen manifests detect modified and added requirements',()=>{
  const dir=mkdtempSync(join(tmpdir(),'replay-integrity-'));
  try {
    writeFileSync(join(dir,'goals.json'),'[]');
    const before=manifest(dir);
    verify(dir,before);
    writeFileSync(join(dir,'goals.json'),'[1]');
    assert.throws(()=>verify(dir,before),/changed/);
    writeFileSync(join(dir,'goals.json'),'[]');
    writeFileSync(join(dir,'extra.md'),'changed requirement');
    assert.throws(()=>verify(dir,before),/changed/);
  } finally {rmSync(dir,{recursive:true,force:true});}
});

test('real Agrestic check gates independently attested results and refuses mutated suites',async()=>{
  const {gate,digest}=await import('./replay.mjs');
  const {mkdirSync}=await import('node:fs');
  const dir=mkdtempSync(join(tmpdir(),'gate-fixture-'));
  const cycle=join(dir,'iteration-1');
  const write=(path,value)=>writeFileSync(join(cycle,path),JSON.stringify(value));
  try {
    mkdirSync(join(cycle,'bundle'),{recursive:true});
    mkdirSync(join(cycle,'evaluation'));
    write('bundle/goals.json',[{...goals[0],statement:'Events reach listeners and can be removed.',owner:'op:kyle',nextReview:{on:'evaluated'},hold:{max:0},measure:{demonstrated:true}}]);
    write('input-manifest.json',manifest(join(cycle,'bundle')));
    write('acceptance-cases.json',cases);
    write('suite-identity.json',{sha256:digest(JSON.stringify(cases))});
    writeFileSync(join(cycle,'reconstruction.tar.gz'),'fixture archive identity');
    mkdirSync(join(cycle,'frozen'));
    write('frozen/index.js','fixture reconstruction');
    write('artifact.json',{sha256:digest('fixture archive identity'),files:manifest(join(cycle,'frozen'))});
    write('evaluation/probe-results.json',results);
    const passed=await gate(dir,1);
    assert.equal(passed.verdict,'pass');
    verifyMeasurement(cycle,passed);
    write('evaluation/probe-results.json',[results[0],results[2]]);
    assert.throws(()=>verifyMeasurement(cycle,passed),/stale/);
    const missing=await gate(dir,1);
    assert.equal(missing.verdict,'fail');
    assert.notEqual(missing.subject,passed.subject,'subjects bind exact evidence');
    write('evaluation/probe-results.json',results);
    write('artifact.json',{sha256:digest('fixture archive identity')});
    await assert.rejects(gate(dir,1),/file manifest missing/);
    write('artifact.json',{sha256:digest('fixture archive identity'),files:manifest(join(cycle,'frozen'))});
    write('frozen/index.js','tampered reconstruction');
    await assert.rejects(gate(dir,1),/Frozen input changed/);
    write('frozen/index.js','fixture reconstruction');
    const extra={id:'X01',goalId:'events',entryId:'delivery'};
    write('evaluation/extra-cases.json',[extra]);
    write('evaluation/extra-probe-results.json',[{...extra,status:'fail'}]);
    assert.equal((await gate(dir,1)).verdict,'fail','a confirmed extra failure blocks an otherwise green stable suite');
    write('evaluation/extra-probe-results.json',[{...extra,status:'pass'}]);
    write('evaluation/probe-results.json',[results[0],{...results[1],status:'fail'},results[2]]);
    const failed=await gate(dir,1);
    assert.equal(failed.verdict,'fail');
    assert.deepEqual(failed.demonstrated,{events:['removal']});
    write('acceptance-cases.json',cases.slice(0,1));
    await assert.rejects(gate(dir,1),/suite changed/);
  } finally {rmSync(dir,{recursive:true,force:true});}
});
