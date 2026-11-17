import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,rmSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const entry=process.env.AGRESTIC_HARNESS_TEST_ENTRY;
const {run,resume,report,exportScope}=await import(entry??'../src/harness.mjs');
const {emptyScope,validateScope,scopeRecord,reviseScope,assertScopeGates,scopeMapping,scopeSummary}=await import(entry?new URL('./scope.mjs',entry).href:'../src/scope.mjs');
const {hash,read,manifest}=await import(entry?new URL('./storage.mjs',entry).href:'../src/storage.mjs');
const quote='Serve JSON-RPC 2.0 and preserve state.';
const scope={expectationId:'rpc.batch',expectation:'Accept arrays of valid calls as a batch.',newExpectationReason:'Batch processing is separate from single requests.',reconsiderationReason:null,basis:'requirement'};
function fixture(t){
 const proof=process.env.AGRESTIC_SCOPE_PROOF_DIR;if(proof)mkdirSync(proof,{recursive:true});const root=mkdtempSync(join(proof??tmpdir(),'agrestic-scope-'));if(!proof)t.after(()=>rmSync(root,{recursive:true,force:true}));else writeFileSync(join(root,'proof-fixture.json'),JSON.stringify({test:t.name,adapter:'synthetic command adapter; no live model dispatch',module:entry??'source'},null,2)+'\n');for(const d of ['goals','checks','original'])mkdirSync(join(root,d));
 writeFileSync(join(root,'goals/goals.json'),JSON.stringify([{id:'rpc',statement:'RPC service',owner:'op:test',nextReview:{on:'review'},hold:{max:0},measure:{demonstrated:true},acceptance:{behavior:quote}}]));writeFileSync(join(root,'goals/README.md'),'Unchanged public behavior.');
 writeFileSync(join(root,'original/value.json'),'1');
 writeFileSync(join(root,'checks/cases.json'),JSON.stringify([{id:'visible',goalId:'rpc',entryId:'behavior',scenario:'single call',expected:'works'}]));
 writeFileSync(join(root,'checks/check.mjs'),`console.log(JSON.stringify([{id:'visible',goalId:'rpc',entryId:'behavior',status:'pass',detail:'single call works'}]));`);
 const source=`import{readFileSync}from'node:fs';console.log(JSON.stringify({status:JSON.parse(readFileSync(process.argv[2]+'/value.json'))===1?'pass':'fail',detail:'batch support'}));`;
 let n=0;
 function config({ledger=true,classification='explicit',mapping=scope,probe=source,interrupt=false,states=[0,1],extraFindings=[]}={}){
  const id=String(n++),adapter=join(root,'adapter-'+id+'.mjs'),marker=join(root,'interrupted-'+id);
  writeFileSync(adapter,`import{readFileSync,writeFileSync,existsSync}from'node:fs';const r=JSON.parse(readFileSync(process.argv[2]));if(r.kind!=='review'){if(r.scopeLedger||r.scopeInstructions)throw Error('Builder received scope history');if(r.kind==='repair'&&${interrupt}&&!existsSync(${JSON.stringify(marker)})){writeFileSync(${JSON.stringify(marker)},'1');throw Error('interrupt repair once');}writeFileSync(r.workspace+'/value.json',JSON.stringify(${JSON.stringify(states)}[r.attempt]??1));writeFileSync(r.responsePath,JSON.stringify({requestHash:r.requestHash,summary:'built'}));}else{if(!r.scopeLedger)throw Error('Reviewer lacks history');let findings=[];if(r.attempt===0){const f={goalId:'rpc',entryId:'behavior',requirementQuote:${JSON.stringify(quote)},expected:'batch succeeds',observed:'batch fails',scopeJustification:'Interpretation of named protocol',classification:${JSON.stringify(classification)},probe:'probe.mjs',scope:${JSON.stringify(mapping)}};writeFileSync(r.probes+'/probe.mjs',${JSON.stringify(probe)});findings=[f,...${JSON.stringify(extraFindings)}.map(extra=>({...f,...extra}))];}writeFileSync(r.responsePath,JSON.stringify({requestHash:r.requestHash,summary:'review',verdict:findings.length?'fail':'pass',findings}));}`);
  const config={version:1,bundle:'./goals',checks:{root:'./checks',visible:[{id:'visible',cases:'cases.json',command:['{node}','{checks}/check.mjs','{candidate}']}],heldout:[]},maxRepairs:1,reviewerProbes:{original:'./original',repetitions:2,evidenceRetries:0},scopeLedger:ledger,agents:{builder:{type:'command',command:['{node}',adapter,'{request}']},reviewer:{type:'command',command:['{node}',adapter,'{request}']}}};
  const path=join(root,'config-'+id+'.json'),output=join(root,'run-'+id);writeFileSync(path,JSON.stringify(config));return {path,output};
 }
 return {root,config,bundle:join(root,'goals'),pin(file){return {file,sha256:hash(readFileSync(file))};}};
}
test('two fresh runs preserve ambiguous scope, isolate builders and quarantine a conflicting explicit probe',async t=>{
 const f=fixture(t),one=f.config({classification:'ambiguous'}),a=await run(one.path,one.output);assert.equal(a.status,'pass');assert.equal(a.scope.scopeResolved,false);assert.equal(a.acceptedProbes.length,0);
 const file=join(f.root,'ledger.json');exportScope(one.output,file);const preserved=manifest(one.output),ledger=read(file);assert.equal(ledger.decisions[0].disposition,'ambiguous');
 const two=f.config({ledger:f.pin(file)}),b=await run(two.path,two.output);assert.equal(b.status,'pass');assert.equal(b.totalAttempts,1);assert.equal(b.acceptedProbes.length,0);assert.equal(b.scope.scopeResolved,false);assert.equal(b.attempts[0].quarantined[0].reason,'scope-conflict');
 assert.equal(existsSync(join(two.output,'attempts/0/validation/execution-0000/proposal-000/original')),false);assert.deepEqual(manifest(one.output),preserved);
 const req=read(join(two.output,'attempts/0/review/execution-0000/request.json'));assert.deepEqual(req.scopeLedger,ledger);assert.equal(read(join(two.output,'attempts/0/build/execution-0000/request.json')).scopeLedger,undefined);
 const exported=join(f.root,'ledger-two.json');exportScope(two.output,exported);assert.deepEqual(read(exported).decisions.slice(0,1),ledger.decisions);assert.equal(read(exported).decisions.at(-1).disposition,'unresolved');
});
test('linked reviewed input revision permits repair without rewriting the previous decision',async t=>{
 const f=fixture(t),one=f.config({classification:'ambiguous'});await run(one.path,one.output);const file=join(f.root,'ledger.json');exportScope(one.output,file);const old=read(file),revision={expectationId:scope.expectationId,disposition:'required',rationale:'Separately reviewed interpretation of the named protocol',reviewer:'human:fixture',evidence:'fixture-review-42',source:'reviewed revision fixture'};
 const revised=reviseScope(old,f.bundle,revision);assert.deepEqual(revised.decisions.slice(0,1),old.decisions);assert.equal(revised.decisions[1].previous,old.decisions[0].id);const next=join(f.root,'reviewed.json');writeFileSync(next,JSON.stringify(revised));
 const two=f.config({ledger:f.pin(next)}),b=await run(two.path,two.output);assert.equal(b.status,'pass');assert.equal(b.repairSuccess,true);assert.equal(b.totalAttempts,2);assert.equal(b.scope.scopeResolved,true);assert.equal(b.acceptedProbes.length,1);
 const repair=read(join(two.output,'attempts/1/build/execution-0000/request.json'));assert.equal(repair.scopeLedger,undefined);assert.equal(JSON.stringify(repair).includes('human:fixture'),false);
});
test('a failed probe does not exclude corrected evidence or unrelated obligations under the same entry',async t=>{
 const f=fixture(t),one=f.config({probe:`console.log(JSON.stringify({status:'pass',detail:'does not reproduce'}));`});await run(one.path,one.output);const file=join(f.root,'ledger.json');exportScope(one.output,file);assert.equal(read(file).decisions[0].disposition,'probe-assumption');
 const two=f.config({ledger:f.pin(file)}),b=await run(two.path,two.output);assert.equal(b.repairSuccess,true);
 const ambiguous=f.config({classification:'ambiguous'});await run(ambiguous.path,ambiguous.output);const af=join(f.root,'ambiguous.json');exportScope(ambiguous.output,af);
 const unrelated=f.config({ledger:f.pin(af),mapping:{...scope,expectationId:'rpc.state',expectation:'Preserve state between calls.',newExpectationReason:'State persistence is independent of batch syntax.'}}),c=await run(unrelated.path,unrelated.output);assert.equal(c.repairSuccess,true);assert.equal(c.scope.scopeResolved,false);
});
test('ledger validation rejects stale bundles, corrupt identities, duplicate decisions and unreviewed reversals',async t=>{
 const f=fixture(t),one=f.config({classification:'ambiguous'});await run(one.path,one.output);const file=join(f.root,'ledger.json');exportScope(one.output,file);const ledger=read(file),d=ledger.decisions[0];
 assert.throws(()=>validateScope({...ledger,goalFiles:{}},f.bundle),/stale/);assert.throws(()=>validateScope({...ledger,decisions:[d,d]},f.bundle),/Duplicate/);assert.throws(()=>validateScope({...ledger,decisions:[{...d,rationale:'changed'}]},f.bundle),/corrupt/);
 const {id,...fields}=d;assert.throws(()=>validateScope({...ledger,decisions:[d,scopeRecord({...fields,previous:d.id,disposition:'required'})]},f.bundle),/reviewed input revision/);assert.throws(()=>validateScope({...ledger,decisions:[d,scopeRecord({...fields,previous:null})]},f.bundle),/Duplicate|previous/);
 const stale=f.config({ledger:{file,sha256:'0'.repeat(64)}});await assert.rejects(run(stale.path,stale.output),/hash mismatch/);
 writeFileSync(join(f.bundle,'README.md'),'changed');assert.throws(()=>validateScope(ledger,f.bundle),/stale/);
});
test('interrupted repairs resume with identical ledger and sealed evidence; ledger tampering is detected',async t=>{
 const f=fixture(t),r=f.config({interrupt:true});await assert.rejects(run(r.path,r.output),/Process failed/);const before=manifest(join(r.output,'attempts/0')),input=readFileSync(join(r.output,'scope-input.json'));const result=await resume(r.output);assert.equal(result.repairSuccess,true);assert.deepEqual(manifest(join(r.output,'attempts/0/validation')),Object.fromEntries(Object.entries(before).filter(([k])=>k.startsWith('validation/')).map(([k,v])=>[k.slice(11),v])));assert.deepEqual(readFileSync(join(r.output,'scope-input.json')),input);
 writeFileSync(join(r.output,'scope-input.json'),'{}');await assert.rejects(resume(r.output),/Frozen scope ledger changed/);
});
test('import mutation and unmapped findings cannot silently pass scope checking',async t=>{
 const f=fixture(t),file=join(f.root,'empty.json');writeFileSync(file,JSON.stringify(emptyScope(f.bundle)));const r=f.config({ledger:f.pin(file)});await run(r.path,r.output);writeFileSync(file,'{}');assert.throws(()=>report(r.output),/Imported scope ledger changed/);
 const unmapped=f.config({mapping:{...scope,newExpectationReason:null}});await assert.rejects(run(unmapped.path,unmapped.output),{code:'EVIDENCE_INCOMPLETE'});assert.equal(report(unmapped.output).pendingEvidence[0].quarantined[0].reason,'scope-unmapped');
});
test('retained gate mappings fail closed when history is absent or conflicting',async t=>{
 const f=fixture(t),one=f.config({classification:'ambiguous'});await run(one.path,one.output);const file=join(f.root,'ledger.json');exportScope(one.output,file);const ledger=read(file),row={id:'retained-batch',goalId:'rpc',entryId:'behavior'},pins=[{id:row.id,finding:{scope}}];
 assert.throws(()=>assertScopeGates(ledger,[row],pins),/conflicts/);assert.throws(()=>assertScopeGates(ledger,[row],[{id:row.id}]),/lacks explicit/);
 const revised=reviseScope(ledger,f.bundle,{expectationId:scope.expectationId,disposition:'required',rationale:'reviewed',reviewer:'human',evidence:'note',source:'fixture'});assert.doesNotThrow(()=>assertScopeGates(revised,[row],pins));
});

test('rewritten exact expectations cannot bypass history through a new ID and exports cannot mutate runs',async t=>{
 const f=fixture(t),one=f.config({classification:'ambiguous'});await run(one.path,one.output);const file=join(f.root,'ledger.json');exportScope(one.output,file);const r=f.config({ledger:f.pin(file),mapping:{...scope,expectationId:'rpc.batch.alias'}});await assert.rejects(run(r.path,r.output),{code:'EVIDENCE_INCOMPLETE'});assert.equal(report(r.output).acceptedProbes.length,0);assert.throws(()=>exportScope(one.output,join(one.output,'new-ledger.json')),/outside the preserved run/);
});

test('reviewer probe-assumption quarantine remains nonbinding when a corrected probe is proposed',async t=>{
 const f=fixture(t),one=f.config({classification:'ambiguous',mapping:{...scope,basis:'probe-assumption'}});await run(one.path,one.output);const file=join(f.root,'ledger.json');exportScope(one.output,file);assert.equal(read(file).decisions[0].disposition,'probe-assumption');const two=f.config({ledger:f.pin(file)});assert.equal((await run(two.path,two.output)).repairSuccess,true);
});

function decisionChain(bundle,tail=[]){
 const ledger=emptyScope(bundle);
 for(const disposition of ['required','unresolved',...tail]){const previous=ledger.decisions.at(-1);ledger.decisions.push(scopeRecord({expectationId:scope.expectationId,goalId:'rpc',entryId:'behavior',expectation:scope.expectation,disposition,rationale:'Synthetic '+disposition+' record '+ledger.decisions.length,previous:previous?.id??null,provenance:{kind:'review',source:'sequence fixture',reviewer:'synthetic reviewer',evidence:'sequence evidence '+ledger.decisions.length}}));}
 return ledger;
}
test('pending conflicts remain latched across nonbinding observations and ordinary same-disposition records',t=>{
 const f=fixture(t),row={id:'retained-batch',goalId:'rpc',entryId:'behavior',scope};
 for(const disposition of ['probe-assumption','original-failed','original-defect']){
  const ledger=decisionChain(f.bundle,[disposition]);assert.doesNotThrow(()=>validateScope(ledger,f.bundle));assert.equal(scopeSummary(ledger).scopeResolved,false);assert.throws(()=>assertScopeGates(ledger,[row]),/conflicts/);assert.equal(scopeMapping(ledger,{goalId:'rpc',entryId:'behavior',classification:'explicit',scope}).conflict,true);
  const reset=structuredClone(ledger),last=reset.decisions.at(-1);reset.decisions.push(scopeRecord({expectationId:last.expectationId,goalId:last.goalId,entryId:last.entryId,expectation:last.expectation,disposition:'required',rationale:'Ordinary reviewer attempts to reset pending conflict',previous:last.id,provenance:{kind:'review',source:'reset fixture',reviewer:'same reviewer',evidence:'no adjudication'}}));
  assert.throws(()=>validateScope(reset,f.bundle),/Pending scope conflict requires a reviewed input revision/);assert.equal(scopeSummary(reset).scopeResolved,false);assert.throws(()=>assertScopeGates(reset,[row]),/conflicts/);assert.equal(scopeMapping(reset,{goalId:'rpc',entryId:'behavior',classification:'explicit',scope}).conflict,true);
  const revised=reviseScope(ledger,f.bundle,{expectationId:scope.expectationId,disposition:'required',rationale:'Reviewed resolution of the pending conflict',reviewer:'separate reviewer',evidence:'review note',source:'revision fixture'});assert.equal(scopeSummary(revised).scopeResolved,true);assert.doesNotThrow(()=>assertScopeGates(revised,[row]));assert.equal(scopeMapping(revised,{goalId:'rpc',entryId:'behavior',classification:'explicit',scope}).conflict,false);
 }
});
test('pending conflict survives a later probe-assumption and a fresh run cannot readmit the required expectation',async t=>{
 const f=fixture(t),initial=decisionChain(f.bundle);initial.decisions.pop();const input=join(f.root,'initial-required.json');writeFileSync(input,JSON.stringify(initial));
 const one=f.config({ledger:f.pin(input),classification:'ambiguous',extraFindings:[{classification:'ambiguous',scope:{...scope,basis:'probe-assumption'},observed:'Later probe assumption does not resolve the contract conflict'}]});const a=await run(one.path,one.output);assert.equal(a.scope.scopeResolved,false);assert.equal(a.acceptedProbes.length,0);const exported=join(f.root,'pending-after-assumption.json');exportScope(one.output,exported);const history=read(exported);assert.deepEqual(history.decisions.map(d=>d.disposition),['required','unresolved','probe-assumption']);
 const two=f.config({ledger:f.pin(exported)}),b=await run(two.path,two.output);assert.equal(b.totalAttempts,1);assert.equal(b.acceptedProbes.length,0);assert.equal(b.attempts[0].quarantined[0].reason,'scope-conflict');assert.equal(b.scope.scopeResolved,false);assert.equal(existsSync(join(two.output,'attempts/0/validation/execution-0000/proposal-000/original')),false);
});
test('nonstring expectation IDs are rejected in imported ledgers and command-adapter findings',async t=>{
 const f=fixture(t);
 for(const expectationId of [null,123,true,[],{}]){const ledger=decisionChain(f.bundle);ledger.decisions=ledger.decisions.slice(0,1);const {id,...record}=ledger.decisions[0];ledger.decisions=[scopeRecord({...record,expectationId})];assert.throws(()=>validateScope(ledger,f.bundle),/Invalid scope decision/);assert.match(scopeMapping(emptyScope(f.bundle),{goalId:'rpc',entryId:'behavior',classification:'explicit',scope:{...scope,expectationId}}).error,/invalid explicit expectation mapping/);}
 const r=f.config({mapping:{...scope,expectationId:123}});await assert.rejects(run(r.path,r.output),{code:'EVIDENCE_INCOMPLETE'});assert.equal(report(r.output).acceptedProbes.length,0);assert.equal(report(r.output).pendingEvidence[0].quarantined[0].reason,'scope-unmapped');
 const invalid=decisionChain(f.bundle,['probe-assumption','required']),file=join(f.root,'invalid-reset.json');writeFileSync(file,JSON.stringify(invalid));const imported=f.config({ledger:f.pin(file)});await assert.rejects(run(imported.path,imported.output),/Pending scope conflict requires a reviewed input revision/);assert.equal(existsSync(imported.output),false);
});
