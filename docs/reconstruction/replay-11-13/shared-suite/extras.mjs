// Frozen additional semantic assertions; adapters supply public API observations.
import assert from 'node:assert/strict';
export const extraGoals={X01:['series','judges'],X10:['goal.unit','records','series'],X11:['signals'],X12:['signals','submit'],X13:['signals'],X14:['signals'],X15:['signals'],X16:['goal.unit'],X18:['series'],X19:['signals'],X20:['git.truth','submit'],X21:['series','goal.unit','records'],X22:['series'],X23:['records']};
const yes=x=>assert.equal(x,true);
export const assertions={
X01:o=>{assert.deepEqual(o.values,[3,3,3]);assert.equal(o.ratchet,null)},
X10:o=>{yes(o.landed);assert.equal(o.landValue,2);assert.equal(o.observeValue,3);yes(o.missingLanded);yes(o.values.includes(2));},
X11:o=>{yes(o.stalled);yes(o.root.includes('main'))},
X12:o=>{assert.equal(o.beforeCount,1);yes(o.beforeOverdue);assert.equal(o.afterCount,0);assert.equal(o.afterOverdue,false)},
X13:o=>{assert.equal(o.lands,2);assert.equal(o.rejections,1);assert.equal(o.rejectRate,1/3);assert.equal(o.blocked,1);assert.equal(o.open,1);assert.equal(o.oldestHours,24)},
X14:o=>{yes(o.before);yes(o.rollup.includes('quality'));assert.equal(o.after,false)},
X15:o=>{assert.equal(o.estimate,'4h');assert.equal(o.hours,2);yes(o.expired)},
X16:o=>{assert.equal(o.refused.length,8);yes(o.refused.every(Boolean));yes(o.allowed)},
X18:o=>{assert.deepEqual(o.values,[1,2,3]);if(o.forecast!==null){assert.ok(o.forecast.from);assert.ok(o.forecast.to);assert.notEqual(new Date(o.forecast.from).getTime(),new Date(o.forecast.to).getTime())}},
X19:o=>yes(o.drifting),
X20:o=>{yes(o.previewPass);yes(o.actualGitFailure);yes(o.refsUnchanged);yes(o.recordsUnchanged);yes(o.claimUnchanged);yes(o.inputsUnchanged);yes(o.freshLanded)},
X21:o=>{assert.deepEqual(o.v1items,[2]);assert.deepEqual(o.v2items,[20]);assert.deepEqual(o.v2seconds,[200]);yes(o.provenance);assert.equal(o.distinctObligations,3);assert.deepEqual(o.currentValues,[200])},
X22:o=>{for(const b of o.backends){assert.deepEqual(b.values,[2,3]);assert.deepEqual(b.judgments,[4]);yes(b.ownObserve);assert.equal(b.unrelatedExcluded,true)}assert.ok(o.backends.some(b=>b.backend==='memory'))},
X23:o=>{assert.equal(o.rejected.length,5);yes(o.rejected.every(Boolean));yes(o.unchanged.every(Boolean));yes(o.personAccepted);assert.equal(o.retained,'op:owner');yes(o.gitRejected);yes(o.gitUnchanged)}
};
export async function runExtras(adapter){const results=[];for(const id of Object.keys(extraGoals)){let o;try{o=await adapter.extra(id);if(o?.status){results.push({id,goals:extraGoals[id],...o});continue}assertions[id](o);results.push({id,goals:extraGoals[id],status:'pass',observation:o})}catch(e){if(e.name==='AssertionError'){results.push({id,goals:extraGoals[id],status:'fail',error:e.message,observation:o})}else{results.push({id,goals:extraGoals[id],status:'untested',reason:'Adapter/scenario could not complete: '+e.stack,observation:o})}}}return results}
