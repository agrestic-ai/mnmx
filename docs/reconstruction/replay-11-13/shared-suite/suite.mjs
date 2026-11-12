// Stable semantic inputs and assertions. Adapters translate public APIs only.
import assert from 'node:assert/strict';
export const metadata = [
['C01','goal.unit,inputs.attested'],['C02','goal.unit'],['C03','inputs.attested'],['C04','records'],['C05','graph'],['C06','graph'],['C07','inputs.attested,submit'],['C08','git.truth'],['C09','submit,records'],['C10','submit,git.truth'],['C11','claims'],['C12','claims'],['C13','submit'],['C14','submit'],['C15','submit,claims'],['C16','submit'],['C17','judges'],['C18','series'],['C19','records,submit'],['C20','records,api.surface'],['C21','series'],['C22','judges,series'],['C23','judges'],['R01','judges,series'],['R02','judges,series'],['R03','judges,series'],['R04','git.truth,judges,series']];
export const parameters = Object.freeze({goal:'quality',otherGoal:'unrelated-quality', judge:'reviewer',revision:'rev-one',otherRevision:'rev-two',statement:'Readable implementation',criteria:'Explain correctness',scale:{1:'poor',2:'limited',3:'adequate',4:'good',5:'excellent'},measure:'artifact:count',otherMeasure:'artifact:other',target:5,smooth:3,tolerance:0,now:'2026-02-20T00:00:00.000Z',rows:[1,2,3].flatMap((score,i)=>[{goal:'quality',revision:'rev-one',score,subject:`subject-${i}`,at:`2026-01-${String(i*7+1).padStart(2,'0')}T00:00:00.000Z`},{goal:'quality',operator:'op:one',score:5,subject:`subject-${i}`,at:`2026-01-${String(i*7+2).padStart(2,'0')}T00:00:00.000Z`},{goal:'quality',operator:'op:two',score:5,subject:`subject-${i}`,at:`2026-01-${String(i*7+3).padStart(2,'0')}T00:00:00.000Z`}]),contamination:[0,1,2].flatMap(i=>[{goal:'quality',revision:'rev-two',score:5,subject:`subject-${i}`,at:`2026-01-${String(i*7+1).padStart(2,'0')}T12:00:00.000Z`},{goal:'unrelated-quality',revision:'rev-one',score:5,subject:`subject-${i}`,at:`2026-01-${String(i*7+1).padStart(2,'0')}T13:00:00.000Z`}])});
export const broadInputs={C01:{value:3,min:2,target:9},C02:{sources:['judge:quality','judgment:quality'],ordinary:'artifact:count'},C03:{signers:['designated','runner','other','forged'],expected:['pass','unknown','unknown','unknown']},C04:{accountable:['person','missing','unknown','agent','runner'],expected:[true,false,false,false,false]},C05:{relations:['serves','governedBy'],lengths:[1,3]},C06:{parent:4,child:5,loose:2},C07:{kinds:['missing','tampered','wrong-candidate','self','crash']},C08:{backends:['memory','git'],batch:'two appends both naming old tip',competitors:2},C09:{targets:['one','two']},C10:{targets:['one','two'],backends:['memory','git'],failure:'second target record write'},C11:{start:'2026-02-28T23:00:00Z',scope:'work',ttlHours:1,expires:'2026-03-01T00:00:00.000Z'},C12:{authorization:'under serialized ref locks',expiry:'before authorization refuses; after authorization may commit',replacement:'protected through commit'},C13:{files:{a:'one',b:'one'}},C14:{movements:['head','record'],bounded:true},C15:{authority:'different live holder',freeze:'expired override'},C16:{min:2,failingValue:1,expiry:'2026-03-01T00:00:00Z',start:'2026-02-28T23:00:00Z',secondBypass:true},C17:{relations:['transitive serves','secondary target']},C19:{initialMin:1,tightenedMin:2,value:3,expectedReview:'2026-05-01T00:00:00.000Z'},C20:{required:['goal','resolve','read','check','submit','series']}};
const assertions={
C01:o=>{assert.equal(o.valid,'pass');assert.equal(o.missing,'unknown');},
C02:o=>{assert.ok(o.refused.every(Boolean));assert.equal(o.ordinaryAccepted,true);},
C03:o=>assert.deepEqual(o.verdicts,broadInputs.C03.expected),
C04:o=>assert.deepEqual(o.accepted,broadInputs.C04.expected),
C05:o=>{assert.ok(o.refused.every(Boolean));assert.equal(o.crossKindAccepted,true);},
C06:o=>{assert.equal(o.bound,5);assert.equal(o.bindingGoal,'child');assert.equal(o.looseRejected,true);assert.equal(o.openAccepted,true);},
C07:o=>{assert.ok(o.verdicts.every(x=>x==='unknown'));assert.ok(o.landed.every(x=>!x));},
C08:o=>{assert.ok(o.backends.length>0);for(const b of o.backends){assert.equal(b.invalidRejected,true);assert.equal(b.unchanged,true);assert.equal(b.winners,1);}},
C09:o=>{assert.deepEqual(o.successTargets,['one','two']);assert.deepEqual(o.rejectTargets,['one','two']);assert.equal(o.retryUnchanged,true);},
C10:o=>{assert.equal(o.headUnchanged,true);assert.equal(o.recordsUnchanged,true);},
C11:o=>{assert.equal(o.firstWins,true);assert.equal(o.otherCheckpointRejected,true);assert.equal(o.expiredCheckpointRejected,true);assert.equal(o.expiredLandRejected,true);assert.equal(o.reacquired,true);},
C12:o=>{assert.equal(o.expiredBeforeRejected,true);assert.equal(o.replacementRejected,true);assert.equal(o.failedUnchanged,true);assert.equal(o.afterAuthorizationMayComplete,true);},
C13:o=>{assert.equal(o.staleEvidence,'unknown');assert.equal(o.freshLanded,true);assert.equal(o.mergedBoth,true);assert.equal(o.conflictRecorded,true);},
C14:o=>{assert.equal(o.freshEvaluation,true);assert.equal(o.retryBounded,true);assert.equal(o.exhaustionExplicit,true);assert.equal(o.exhaustionUnchanged,true);},
C15:o=>{assert.equal(o.checkEligible,o.submitEligible);assert.equal(o.checkUnchanged,true);},
C16:o=>{assert.equal(o.failingRepairRejected,true);assert.equal(o.secondBypassRejected,true);assert.equal(o.passingRepairLanded,true);},
C17:o=>{assert.equal(o.transitiveRejected,true);assert.equal(o.secondaryTargetRejected,true);},
C19:o=>{assert.deepEqual(o.certifications,['certified','stale','certified']);assert.equal(o.expectedReview,o.actualReview);},
C20:o=>{assert.equal(o.validChain,true);assert.ok(o.corruptDetected.every(Boolean));assert.deepEqual(o.missingExports,[]);}
};
export async function run(adapter){
 const results=[];
 async function test(id,fn,coverage){try{const observation=await fn();if(observation?.status){results.push({id,goals:metadata.find(x=>x[0]===id)[1].split(','),...observation});return;}results.push({id,goals:metadata.find(x=>x[0]===id)[1].split(','),status:'pass',coverage,observation});}catch(e){if(e?.name==='AssertionError')results.push({id,goals:metadata.find(x=>x[0]===id)[1].split(','),status:'fail',evidence:e.message,observation:e.observation,coverage});else throw e;}}
 for(const id of Object.keys(assertions))await test(id,async()=>{const o=await adapter.broad(id,broadInputs[id],parameters);if(!o.status){try{assertions[id](o);}catch(e){e.observation=o;throw e;}}return o;},'Bounded scenario only; see broadInputs and adapter.');
 async function focus(backend,interleaved=false){const s=await adapter.session(backend,parameters);if(s.status)return s;
 const initial=interleaved?[...parameters.rows].reverse():parameters.rows;for(const row of initial)await s.add(row);
 const before=await s.view(parameters.revision);const calibrationBefore=await s.calibration(parameters.revision);
 for(const row of (interleaved?[...parameters.contamination].reverse():parameters.contamination))await s.add(row);
 await s.unrelatedMeasure();const after=await s.view(parameters.revision);const other=await s.view(parameters.otherRevision);const calibrationAfter=await s.calibration(parameters.revision);
 const history=await s.provenance();const reopened=backend==='git'?await s.reopen():null;
 return {before,after,other,calibrationBefore,calibrationAfter,history,reopened};}
 const f=await focus('memory');
 await test('R01',()=>{if(f.status)return f;assert.deepEqual(f.after.values,[1,2,3]);assert.deepEqual(f.other.values,[5,5,5]);assert.notEqual(f.after.identity,f.other.identity);return {selected:f.after,other:f.other};},'Exact revision selection via public goal-series API, workspace-less goal.');
 await test('R02',()=>{if(f.status)return f;assert.deepEqual(f.after,f.before);return {before:f.before,after:f.after};},'Points and public derived fields invariant; absent analysis capabilities listed in view.unavailable.');
 await test('R03',()=>{if(f.status)return f;assert.deepEqual(f.calibrationAfter,f.calibrationBefore);assert.equal(f.calibrationBefore.meaningful,true);assert.equal(f.calibrationBefore.separate,true);return f.calibrationAfter;},'Judge/operator vs operator/operator distinction, fixed goal and subject matching.');
 await test('R04',async()=>{const g=await focus('git',true);if(g.status)return g;assert.deepEqual(g.after.values,[1,2,3]);assert.deepEqual(g.other.values,[5,5,5]);assert.deepEqual(g.after,g.before);assert.deepEqual(g.calibrationAfter,g.calibrationBefore);assert.deepEqual(g.reopened.view,g.after);assert.deepEqual(g.reopened.other,g.other);assert.deepEqual(g.reopened.calibration,g.calibrationAfter);return g;},'Real Git reopen, reverse insertion, interleaved timestamps and unrelated measure.');
 await test('C18',()=>{if(f.status)return f;assert.deepEqual(f.after.values,[1,2,3]);return {values:f.after.values};},'Own judgment history without workspace; governed workspace inclusion not separately exercised.');
 await test('C21',async()=>{const o=await adapter.mechanicalSelection(parameters);if(!o.status)assert.deepEqual(o.values,[2]);return o;},'Mechanical selector with unrelated judgment and measure; revision selection also R01.');
 await test('C22',()=>{if(f.status)return f;assert.equal(f.calibrationBefore.meaningful,true);assert.equal(f.calibrationBefore.separate,true);return f.calibrationBefore;},'Same subject pairs, agreeing operators and differing judge, other goals excluded.');
 await test('C23',()=>{if(f.status)return f;assert.equal(f.history.retained,true);return f.history;},'Stored judgment retains old evaluated criteria or immutable revision after reload.');
 for(const [id,goals] of metadata)if(!results.some(r=>r.id===id))results.push({id,goals:goals.split(','),status:'untested',reason:'Bounded evaluation prioritizes revision isolation and core negative invariants; concurrency/transaction journey not executed.'});
 return results.sort((a,b)=>a.id.localeCompare(b.id));
}
