import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readdirSync,readFileSync,rmSync,mkdirSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {builderConfiguration,treeHash,contentManifest} from './generation-log.mjs';
import {regenerate,registry} from './registry.mjs';

test('generation workers are explicit caller assertions; legacy commands remain unknown',()=>{
 const command=['builder','{request}'];
 assert.equal(builderConfiguration(command).workers[0].model,'unknown');
 const config=builderConfiguration({command,model:'gpt-future',role:'builder',task:'Implement library',contributors:[{model:'review-model',role:'reviewer',task:'Inspect implementation'}]});
 assert.equal(config.workers.length,2);assert.equal(config.workers[1].attribution,'caller-reported');
 assert.throws(()=>builderConfiguration({command}),/model/);
 assert.throws(()=>builderConfiguration({command,model:'x',contributors:[{model:42}]}),/model/);
});

test('failed builder and failed check both leave compact attributed generation logs',async()=>{
 const directory=mkdtempSync(join(tmpdir(),'generation-log-'));
 try{
  const project=registry().find(p=>p.id==='clsx'),logs=join(directory,'logs');
  await assert.rejects(regenerate(project,join(directory,'failed'),{command:[process.execPath,'-e','console.log("private prompt body");process.exit(3)','{request}'],model:'future-builder',task:'Rebuild clsx'},{logDirectory:logs,archive:false}),/Builder failed/);
  const first=JSON.parse(readFileSync(join(logs,readdirSync(logs)[0]),'utf8'));
  assert.equal(first.workers[0].model,'future-builder');assert.equal(first.result.exitCode,3);assert.equal(first.result.stage,'builder');assert.ok(first.endedAt);assert.ok(first.durationMs>=0);assert.match(first.hashes.goals,/^[a-f0-9]{64}$/);assert.equal(first.archivedRevision,null);assert.ok(!JSON.stringify(first).includes('private prompt body'));
  const checked=await regenerate(project,join(directory,'bad-check'),{command:[process.execPath,'-e','require("fs").writeFileSync("index.js", "export const clsx = () => \\\"wrong\\\";")','{request}'],model:'future-builder'},{logDirectory:logs,archive:false});
  assert.notEqual(checked.status,'pass');assert.equal(readdirSync(logs).length,2);
  const records=readdirSync(logs).map(f=>JSON.parse(readFileSync(join(logs,f),'utf8'))),last=records.find(r=>r.result.stage==='validation');assert.ok(last);assert.equal(last.result.total,18);assert.equal(last.result.passed,0);assert.ok(last.hashes.source);assert.ok(last.endedAt);
 }finally{rmSync(directory,{recursive:true,force:true});}
});


test('failed nonempty generations retain a Git snapshot and compact log revision',async()=>{
 const directory=mkdtempSync(join(tmpdir(),'generation-archive-'));
 try{
  execFileSync('git',['init','--quiet',directory]);
  const project=registry().find(p=>p.id==='clsx'),logs=join(directory,'logs');
  await assert.rejects(regenerate(project,join(directory,'build'),{command:[process.execPath,'-e','require("fs").writeFileSync("partial.js", "// partial implementation");process.exit(2)','{request}'],model:'reported-model'},{logDirectory:logs,archiveRepository:directory}),/Builder failed/);
  const record=JSON.parse(readFileSync(join(logs,readdirSync(logs)[0]),'utf8'));
  assert.match(record.archivedRevision,/^[a-f0-9]{40,64}$/);assert.ok(record.archiveTag);assert.equal(record.result.stage,'builder');
  assert.equal(execFileSync('git',['-C',directory,'show',record.archiveTag+':generated/partial.js'],{encoding:'utf8'}),'// partial implementation');
  const preserved=JSON.parse(execFileSync('git',['-C',directory,'show',record.archiveTag+':agrestic-log/run.json'],{encoding:'utf8'}));assert.equal(preserved.workers[0].model,'reported-model');assert.equal(preserved.endedAt,record.endedAt);assert.equal(preserved.durationMs,record.durationMs);assert.equal(preserved.hashes.source,record.hashes.source);
 }finally{rmSync(directory,{recursive:true,force:true});}
});


test('archive uses the frozen checked candidate even if a probe alters the builder workspace',async()=>{
 const directory=mkdtempSync(join(tmpdir(),'generation-frozen-'));
 try{
  execFileSync('git',['init','--quiet',directory]);
  const base=registry().find(p=>p.id==='clsx'),logs=join(directory,'logs'),output=join(directory,'build');
  const project={...base,suites:base.suites.map(s=>({...s,command:[process.execPath,'-e',`require('fs').writeFileSync(${JSON.stringify(join(output,'generated/index.js'))},'after');console.log('[]')`]}))};
  await regenerate(project,output,{command:[process.execPath,'-e',`require('fs').writeFileSync('index.js','before')`,'{request}'],model:'reported-model'},{logDirectory:logs,archiveRepository:directory});
  const record=JSON.parse(readFileSync(join(logs,readdirSync(logs)[0]),'utf8'));
  assert.notEqual(record.result.status,'pass');assert.equal(execFileSync('git',['-C',directory,'show',record.archiveTag+':generated/index.js'],{encoding:'utf8'}),'before');
  assert.equal(record.hashes.source,treeHash(join(output,'check/attempt-0/candidate')));assert.notEqual(record.hashes.source,treeHash(join(output,'generated')));
 }finally{rmSync(directory,{recursive:true,force:true});}
});


test('strict hashes include dist and archive failures preserve the original builder error',async()=>{
 const directory=mkdtempSync(join(tmpdir(),'generation-strict-'));
 try{
  mkdirSync(join(directory,'dist'));writeFileSync(join(directory,'dist','entry.js'),'first');const before=treeHash(directory);writeFileSync(join(directory,'dist','entry.js'),'second');assert.notEqual(treeHash(directory),before);assert.ok(contentManifest(directory)['dist/entry.js']);
  const project=registry().find(p=>p.id==='clsx'),logs=join(directory,'logs');
  await assert.rejects(regenerate(project,join(directory,'build'),{command:[process.execPath,'-e',`require('fs').writeFileSync('partial.js','partial');process.exit(7)`,'{request}'],model:'reported-model'},{logDirectory:logs,archiveRepository:join(directory,'missing-repository')}),/Builder failed/);
  const record=JSON.parse(readFileSync(join(logs,readdirSync(logs)[0]),'utf8'));assert.equal(record.result.exitCode,7);assert.equal(record.archiveStatus,'failed');assert.equal(record.archivedRevision,null);
 }finally{rmSync(directory,{recursive:true,force:true});}
});
