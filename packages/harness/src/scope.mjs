import {readFileSync,readdirSync,existsSync,realpathSync} from 'node:fs';
import {join,resolve,dirname,basename} from 'node:path';
import {hash,manifest,read,save,completed} from './storage.mjs';
const dispositions=['required','ambiguous','excluded','probe-assumption','original-failed','original-defect','unresolved'];
const binding=new Set(['required','ambiguous','excluded']);
const text=x=>typeof x==='string'&&!!x.trim();
const canonical=x=>JSON.stringify(x&&typeof x==='object'?Array.isArray(x)?x.map(v=>JSON.parse(canonical(v))):Object.fromEntries(Object.keys(x).sort().map(k=>[k,JSON.parse(canonical(x[k]))])):x);
const equal=(a,b)=>canonical(a)===canonical(b);
const keys=(o,allowed)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).sort().join(',')===[...allowed].sort().join(',');
export const scopeDigest=x=>hash(canonical(x));
export function emptyScope(bundle){return {version:1,goalFiles:manifest(bundle),decisions:[]};}
export function scopeRecord(fields){return {id:'scope-'+scopeDigest(fields),...fields};}
export function pendingScope(ledger,id){let pending=null;for(const d of ledger.decisions){if(d.expectationId!==id)continue;if(d.provenance.kind==='reviewed-revision'&&binding.has(d.disposition))pending=null;else if(d.disposition==='unresolved')pending=d;}return pending;}
export function effectiveScope(ledger,id){return ledger.decisions.filter(d=>d.expectationId===id&&binding.has(d.disposition)).at(-1)??null;}
export function validateScope(ledger,bundle){
 if(!keys(ledger,['version','goalFiles','decisions'])||ledger.version!==1||!Array.isArray(ledger.decisions)||!equal(ledger.goalFiles,manifest(bundle)))throw Error('Scope ledger has invalid shape or stale goal bundle');
 const goals=read(join(bundle,'goals.json')),seen=new Map(),latest=new Map(),effective=new Map(),pending=new Map();
 for(const d of ledger.decisions){
  if(!keys(d,['id','expectationId','goalId','entryId','expectation','disposition','rationale','previous','provenance'])||typeof d.expectationId!=='string'||!/^[-A-Za-z0-9_.:]{1,160}$/.test(d.expectationId)||!['goalId','entryId','expectation','rationale'].every(k=>text(d[k]))||!dispositions.includes(d.disposition))throw Error('Invalid scope decision');
  const {id,...fields}=d;if(id!==scopeRecord(fields).id||seen.has(id))throw Error('Duplicate or corrupt scope decision identity');
  const g=goals.find(g=>g.id===d.goalId);if(!g||typeof g.acceptance?.[d.entryId]!=='string')throw Error('Unknown scope acceptance entry');
  const p=d.provenance;if(!keys(p,['kind','source','reviewer','evidence'])||!['review','reviewed-revision'].includes(p.kind)||!['source','reviewer','evidence'].every(k=>text(p[k])))throw Error('Scope provenance requires source, reviewer and evidence');
  const old=latest.get(d.expectationId);if(d.previous!==(old?.id??null))throw Error('Scope previous must link the latest decision');
  if(old&&(old.goalId!==d.goalId||old.entryId!==d.entryId||old.expectation!==d.expectation))throw Error('Scope expectation identity was relabeled');
  const current=effective.get(d.expectationId);
  if(pending.has(d.expectationId)&&binding.has(d.disposition)&&p.kind!=='reviewed-revision')throw Error('Pending scope conflict requires a reviewed input revision');
  if(current&&binding.has(d.disposition)&&current.disposition!==d.disposition&&p.kind!=='reviewed-revision')throw Error('Scope reversal requires a reviewed input revision');
  if(p.kind==='reviewed-revision'&&(!old||!binding.has(d.disposition)))throw Error('Reviewed revision must revise an existing expectation with a binding disposition');
  seen.set(id,d);latest.set(d.expectationId,d);if(binding.has(d.disposition))effective.set(d.expectationId,d);if(p.kind==='reviewed-revision')pending.delete(d.expectationId);else if(d.disposition==='unresolved')pending.set(d.expectationId,d);
 }
 return ledger;
}
export function reviseScope(ledger,bundle,revision){
 validateScope(ledger,bundle);
 if(!keys(revision,['expectationId','disposition','rationale','reviewer','evidence','source'])||!binding.has(revision.disposition)||!['rationale','reviewer','evidence','source'].every(k=>text(revision[k])))throw Error('Invalid reviewed scope revision');
 const old=ledger.decisions.filter(d=>d.expectationId===revision.expectationId).at(-1);if(!old)throw Error('Unknown expectation to revise');
 const result=structuredClone(ledger);result.decisions.push(scopeRecord({expectationId:old.expectationId,goalId:old.goalId,entryId:old.entryId,expectation:old.expectation,disposition:revision.disposition,rationale:revision.rationale,previous:old.id,provenance:{kind:'reviewed-revision',source:revision.source,reviewer:revision.reviewer,evidence:revision.evidence}}));return validateScope(result,bundle);
}
export function scopeHistory(root){
 const ledger=read(join(root,'scope-input.json'));
 for(const n of readdirSync(join(root,'attempts')).filter(n=>/^\d+$/.test(n)).sort((a,b)=>Number(a)-Number(b))){
  const d=join(root,'attempts',n);const stages=readdirSync(d).filter(x=>x==='validation'||/^evidence-validation-[1-9]\d*$/.test(x)).sort((a,b)=>(a==='validation'?0:Number(a.slice(20)))-(b==='validation'?0:Number(b.slice(20))));
  for(const s of stages){const c=completed(join(d,s));if(c)ledger.decisions.push(...(c.result.scopeDecisions??[]));}
 }
 return validateScope(ledger,join(root,'requirements'));
}
export function scopeMapping(ledger,finding){
 const s=finding.scope;
 if(!keys(s,['expectationId','expectation','newExpectationReason','reconsiderationReason','basis'])||typeof s.expectationId!=='string'||!/^[-A-Za-z0-9_.:]{1,160}$/.test(s.expectationId)||!text(s.expectation)||!['requirement','probe-assumption','original-defect'].includes(s.basis)||(s.newExpectationReason!==null&&!text(s.newExpectationReason))||(s.reconsiderationReason!==null&&!text(s.reconsiderationReason)))return {error:'Missing or invalid explicit expectation mapping'};
 if(finding.classification==='explicit'&&s.basis!=='requirement')return {error:'An explicit candidate violation requires a requirement basis'};
 const old=ledger.decisions.filter(d=>d.expectationId===s.expectationId).at(-1);
 if(old&&(old.goalId!==finding.goalId||old.entryId!==finding.entryId||old.expectation!==s.expectation))return {error:'Existing expectation identity cannot be relabeled'};
 if(!old&&!text(s.newExpectationReason))return {error:'A new expectation needs a distinctness rationale'};
 if(!old&&ledger.decisions.some(d=>d.goalId===finding.goalId&&d.entryId===finding.entryId&&d.expectation===s.expectation))return {error:'Reuse the existing expectation ID for this exact expectation'};
 const effective=effectiveScope(ledger,s.expectationId),pending=pendingScope(ledger,s.expectationId),proposed=finding.classification==='explicit'?'required':finding.classification==='ambiguous'?'ambiguous':'excluded';
 return {old,effective,proposed,conflictDecision:pending??effective,conflict:s.basis==='requirement'&&(!!pending||(!!effective&&effective.disposition!==proposed))};
}
export function recordScope(ledger,finding,disposition,rationale,provenance){
 const old=ledger.decisions.filter(d=>d.expectationId===finding.scope.expectationId).at(-1);
 const record=scopeRecord({expectationId:finding.scope.expectationId,goalId:finding.goalId,entryId:finding.entryId,expectation:finding.scope.expectation,disposition,rationale,previous:old?.id??null,provenance});ledger.decisions.push(record);return record;
}
export function assertScopeGates(ledger,rows,pins=[]){
 for(const row of rows){
  const pin=pins.find(p=>p.id===row.id),s=row.scope??pin?.finding?.scope;
  if(!s){if(pin||row.id.startsWith('retained-'))throw Error('Retained gate lacks explicit scope identity: '+row.id);continue;}
  const d=effectiveScope(ledger,s.expectationId);if(pendingScope(ledger,s.expectationId)||!d||d.disposition!=='required'||d.goalId!==row.goalId||d.entryId!==row.entryId||d.expectation!==s.expectation)throw Error('Retained gate conflicts with scope ledger: '+row.id);
 }
}
export function scopeSummary(ledger){const ids=[...new Set(ledger.decisions.map(d=>d.expectationId))],unresolved=ids.filter(id=>{const effective=effectiveScope(ledger,id);return !!pendingScope(ledger,id)||effective?.disposition==='ambiguous';});return {decisionCount:ledger.decisions.length,expectationCount:ids.length,unresolvedExpectationIds:unresolved,scopeResolved:unresolved.length===0,qualification:unresolved.length?'Observed acceptance excludes unresolved scope; no convergence claim.':null};}
export function writeScopeExport(root,output){root=realpathSync(resolve(root));output=join(realpathSync(dirname(resolve(output))),basename(output));if(output===root||output.startsWith(root+'/'))throw Error('Scope export must be outside the preserved run');const ledger=scopeHistory(root);save(output,ledger);return {output:resolve(output),sha256:hash(readFileSync(resolve(output))),...scopeSummary(ledger)};}
