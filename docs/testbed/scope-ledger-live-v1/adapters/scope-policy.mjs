const kinds=['none','goal-ambiguity','probe-assumption','baseline-defect','out-of-scope'];
const assessments=['reaffirmed','reconsideration','probe-correction','not-tested'];
const string={type:'string'},nullable={type:['string','null']};
export function historyExpectations(ledger){const latest=new Map();for(const d of ledger.decisions)latest.set(d.expectationId,d);return [...latest.values()].map(d=>({expectationId:d.expectationId,latestDecisionId:d.id,goalId:d.goalId,entryId:d.entryId,expectation:d.expectation}));}
export function scopeSchema(request){
 const mapping={type:'object',additionalProperties:false,properties:{expectationId:string,expectation:string,basis:{type:'string',enum:['requirement','probe-assumption','original-defect']},newExpectationReason:nullable,reconsiderationReason:nullable},required:['expectationId','expectation','basis','newExpectationReason','reconsiderationReason']};
 const decision={type:'object',additionalProperties:false,properties:{index:{type:'integer'},kind:{type:'string',enum:kinds},actionable:{type:'boolean'},reason:string,scope:mapping},required:['index','kind','actionable','reason','scope']};
 const audit={type:'object',additionalProperties:false,properties:{expectationId:string,latestDecisionId:string,assessment:{type:'string',enum:assessments},reason:string,evidence:string},required:['expectationId','latestDecisionId','assessment','reason','evidence']};
 return {type:'object',additionalProperties:false,properties:{requestHash:{type:'string',const:request.requestHash},decisions:{type:'array',items:decision},historyAudit:{type:'array',items:audit}},required:['requestHash','decisions','historyAudit']};
}
const nonempty=s=>typeof s==='string'&&!!s.trim();
function validMapping(s){return s&&typeof s==='object'&&!Array.isArray(s)&&Object.keys(s).sort().join(',')==='basis,expectation,expectationId,newExpectationReason,reconsiderationReason'&&nonempty(s.expectationId)&&nonempty(s.expectation)&&['requirement','probe-assumption','original-defect'].includes(s.basis)&&[s.newExpectationReason,s.reconsiderationReason].every(v=>v===null||nonempty(v));}
export function applyScope(proposal,scoped,request){
 if(proposal.requestHash!==request.requestHash||scoped.requestHash!==request.requestHash||!Array.isArray(proposal.findings)||!Array.isArray(scoped.decisions)||scoped.decisions.length!==proposal.findings.length||new Set(scoped.decisions.map(d=>d.index)).size!==proposal.findings.length)throw Error('Invalid scope adjudication identity or decisions');
 const inventory=historyExpectations(request.scopeLedger);if(!Array.isArray(scoped.historyAudit)||scoped.historyAudit.length!==inventory.length||new Set(scoped.historyAudit.map(a=>a.expectationId)).size!==inventory.length)throw Error('History audit must cover each prior expectation exactly once');
 for(const a of scoped.historyAudit){const old=inventory.find(d=>d.expectationId===a.expectationId);if(!old||old.latestDecisionId!==a.latestDecisionId||!assessments.includes(a.assessment)||!nonempty(a.reason)||!nonempty(a.evidence))throw Error('Invalid or unbound history audit');}
 const final=structuredClone(proposal);
 for(const d of scoped.decisions){
  if(!Number.isInteger(d.index)||d.index<0||d.index>=proposal.findings.length||!kinds.includes(d.kind)||typeof d.actionable!=='boolean'||!nonempty(d.reason)||!validMapping(d.scope))throw Error('Invalid scope decision');
  const basis=d.kind==='probe-assumption'?'probe-assumption':d.kind==='baseline-defect'?'original-defect':'requirement';if(d.scope.basis!==basis||d.actionable!==(d.kind==='none'))throw Error('Inconsistent scope classification, basis or actionability');
  const f=final.findings[d.index];f.classification=d.kind==='none'?'explicit':d.kind==='out-of-scope'?'out-of-scope':'ambiguous';f.scope=structuredClone(d.scope);f.scopeJustification+='\n[LIVE_SCOPE_LEDGER_V1]'+JSON.stringify({kind:d.kind,reason:d.reason,actionable:d.actionable});
 }
 // Do not resolve semantic conflicts here. The installed harness checks the
 // final mappings against immutable history and quarantines reversals itself.
 return final;
}
