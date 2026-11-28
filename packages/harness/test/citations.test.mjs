import {test} from 'node:test';
import assert from 'node:assert/strict';
import {responseSchema,validateResponse} from '../src/contracts.mjs';
const goals=[
 {id:'context',acceptance:{}},
 {id:'routing',acceptance:{parse:'Parse "quoted" input.\nKeep Unicode Ω intact.',order:'Preserve order.'}},
 {id:'storage',acceptance:{parse:'Stored values survive restart.'}},
 {id:'guidance'},
];
test('review schema correlates full canonical quotes with their goal and entry IDs',()=>{
 const schema=responseSchema('review',{goals,probes:true,requestHash:'bound'});
 assert.equal(schema.type,'object');assert.equal(schema.anyOf,undefined);assert.equal(schema.additionalProperties,false);
 assert.deepEqual(schema.properties.requestHash,{type:'string',const:'bound'});
 const branches=schema.properties.findings.items.anyOf;
 assert.deepEqual(branches.map(b=>['goalId','entryId','requirementQuote'].map(k=>b.properties[k].const)),[
  ['routing','parse',goals[1].acceptance.parse],['routing','order','Preserve order.'],['storage','parse','Stored values survive restart.']
 ]);
 for(const b of branches){assert.equal(b.additionalProperties,false);assert.equal(b.type,'object');assert.deepEqual([...b.required].sort(),['goalId','entryId','requirementQuote','expected','observed','scopeJustification','classification','probe'].sort());assert.deepEqual(b.properties.probe,{type:['string','null']});assert.deepEqual(b.properties.classification.enum,['explicit','ambiguous','out-of-scope']);}
 const matches=(goalId,entryId,quote)=>branches.some(b=>b.properties.goalId.const===goalId&&b.properties.entryId.const===entryId&&b.properties.requirementQuote.const===quote);
 assert.equal(matches('routing','parse',goals[1].acceptance.parse),true);
 assert.equal(matches('routing','parse','Stored values survive restart.'),false);
 assert.equal(matches('routing','parse','Parse "quoted" input.'),false);
 assert.equal(matches('storage','order','Preserve order.'),false);
 assert.equal(matches('context','parse',goals[1].acceptance.parse),false);
});
test('canonical citation schemas omit empty guidance and reject an empty branch set',()=>{
 assert.throws(()=>responseSchema('review',{goals:[{id:'guidance',acceptance:{}}]}),/requires an acceptance entry/);
 assert.throws(()=>responseSchema('review',{goals:{}}),/must be an array/);
 const generic=responseSchema('review',{probes:false});assert.equal(generic.properties.findings.items.anyOf,undefined);assert.deepEqual(generic.properties.findings.items.properties.requirementQuote,{type:'string'});
 const canonical=responseSchema('review',{goals,probes:false});assert.equal(canonical.properties.findings.items.anyOf[0].properties.classification,undefined);
 const build=responseSchema('build',{goals});assert.equal(build.properties.findings,undefined);
});
test('custom adapter runtime validation still accepts exact partial quotes but rejects mismatched IDs',()=>{
 const request={kind:'review',requestHash:'bound'};
 const response={requestHash:'bound',summary:'Observed a scoped defect',verdict:'fail',findings:[{goalId:'routing',entryId:'parse',requirementQuote:'Keep Unicode Ω intact.',expected:'intact',observed:'lost',scopeJustification:'Exact required behavior'}]};
 assert.doesNotThrow(()=>validateResponse(request,response,goals));
 const wrong=structuredClone(response);wrong.findings[0].goalId='storage';assert.throws(()=>validateResponse(request,wrong,goals),/exact acceptance text/);
 const prose=structuredClone(response);prose.findings[0].requirementQuote='README-only sentence';assert.throws(()=>validateResponse(request,prose,goals),/exact acceptance text/);
});

test('each failed visible case requires a unique reason and noncompliance requires a mapped finding',()=>{
 const request={kind:'review',requestHash:'bound',results:[{id:'v1',goalId:'routing',entryId:'parse'}],failedCaseIds:['v1']};
 const disposition={caseId:'v1',compliant:true,reason:'The expected wording is unspecified.'};
 const response={requestHash:'bound',verdict:'pass',findings:[],summary:'Reviewed.',dispositions:[disposition]};
 validateResponse(request,response,goals);
 for(const dispositions of [[],[disposition,disposition],[{...disposition,caseId:'elsewhere'}],[{...disposition,reason:' '}]]){
  assert.throws(()=>validateResponse(request,{...response,dispositions},goals),/disposition/i);
 }
 assert.throws(()=>validateResponse(request,{...response,dispositions:[{...disposition,compliant:false}]},goals),/mapped finding/);
});
