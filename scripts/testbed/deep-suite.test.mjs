import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {manifest} from './replay.mjs';
import {main} from './deep-suite.mjs';
test('heldout checks cannot run while a live build or repair is active',async t=>{
 const root=mkdtempSync(join(tmpdir(),'deep-separation-'));t.after(()=>rmSync(root,{recursive:true,force:true}));
 const bundle=join(root,'bundle'),evaluator=join(root,'evaluator');mkdirSync(bundle);mkdirSync(evaluator);mkdirSync(join(root,'fixture/run'),{recursive:true});
 writeFileSync(join(root,'cohort.json'),JSON.stringify({driverSources:{},projects:[{name:'fixture',bundle,evaluator,requirements:manifest(bundle),evidence:{}}]}));
 writeFileSync(join(root,'fixture/run/driver.json'),JSON.stringify({status:'running'}));
 await assert.rejects(main('heldout',root),/all terminate/);
});
test('a changed heldout specification fails integrity before dispatch or evaluation',async t=>{
 const root=mkdtempSync(join(tmpdir(),'deep-integrity-'));t.after(()=>rmSync(root,{recursive:true,force:true}));
 const bundle=join(root,'bundle'),evaluator=join(root,'evaluator');mkdirSync(bundle);mkdirSync(evaluator);
 writeFileSync(join(root,'cohort.json'),JSON.stringify({driverSources:{},projects:[{name:'fixture',bundle,evaluator,requirements:manifest(bundle),evidence:{}}]}));
 writeFileSync(join(evaluator,'heldout.mjs'),'changed');
 await assert.rejects(main('pending',root),/Frozen evaluator changed/);
});

import {classify} from './deep-report.mjs';
test('separate reviewed repair, heldout regression, and environment failures from code repair success',()=>{
 const rows=status=>[{id:'case',status}];
 const result=classify([{attempt:0,effectiveVisible:rows('pass'),visible:rows('fail'),heldout:rows('pass'),reviewVerdict:'fail'},{attempt:1,effectiveVisible:rows('pass'),visible:rows('fail'),heldout:rows('fail'),reviewVerdict:'pass'}]);
 assert.equal(result.visibleRepairSuccess,false);assert.equal(result.reviewRepairSuccess,true);assert.equal(result.accepted,false);assert.equal(result.regressions.visible.length,0);assert.equal(result.regressions.heldout.length,1);
});

import {validateReviewResponse} from './deep-report.mjs';
test('schema-corrected reviews still require valid identity, empty passing findings and evidence',t=>{
 const root=mkdtempSync(join(tmpdir(),'deep-review-'));t.after(()=>rmSync(root,{recursive:true,force:true}));
 const reportPath=join(root,'report.md');writeFileSync(reportPath,'Executed scoped probes passed');
 const request={requestHash:'hash',model:'sol',reviewOutput:root};const response={requestHash:'hash',model:'sol',agentId:'reviewer',verdict:'pass',findings:[],reportPath};
 assert.doesNotThrow(()=>validateReviewResponse(request,response));
 for(const bad of [{requestHash:'wrong'},{findings:[{problem:'still failing'}]},{verdict:'accept'},{reportPath:join(root,'absent.md')}])assert.throws(()=>validateReviewResponse(request,{...response,...bad}));
});

import {checkedAttempts} from './deep-evidence.mjs';
test('a measurement file alone does not promote an unfinished check into a completed attempt',t=>{
 const root=mkdtempSync(join(tmpdir(),'deep-partial-'));t.after(()=>rmSync(root,{recursive:true,force:true}));
 const dir=join(root,'attempt-0/check');mkdirSync(join(dir,'attempt-0'),{recursive:true});writeFileSync(join(dir,'attempt-0/measurement.json'),'{}');writeFileSync(join(dir,'driver.json'),JSON.stringify({status:'error',attempts:[]}));
 assert.throws(()=>checkedAttempts(root),/Unfinished or erroneous/);
});
