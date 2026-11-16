// Deterministic policy around the fallible scope model. Never infer semantics
// from a keyword: the model must link a recurring expectation to its prior ID.
export function priorKind(row){
 const text=row.finding.scopeJustification??'',marker='\n[SCOPE_V3]';
 const at=text.lastIndexOf(marker);if(at<0)return null;
 try{return JSON.parse(text.slice(at+marker.length)).kind;}catch{return null;}
}
export function applyScope(proposal,scoped,request){
 const findings=proposal.findings,prior=request.priorQuarantines??[];
 if(scoped.requestHash!==request.requestHash||scoped.decisions.length!==findings.length||new Set(scoped.decisions.map(x=>x.index)).size!==findings.length)throw Error('Invalid scope adjudication');
 const final=structuredClone(proposal);
 for(const d of scoped.decisions){
  if(!Number.isInteger(d.index)||d.index<0||d.index>=findings.length||!['none','goal-ambiguity','probe-assumption','baseline-defect','out-of-scope'].includes(d.kind)||typeof d.actionable!=='boolean'||!d.reason?.trim()||(d.duplicateOf!==null&&typeof d.duplicateOf!=='string'))throw Error('Invalid scope decision');
  const old=d.duplicateOf===null?null:prior.find(x=>x.id===d.duplicateOf);if(d.duplicateOf!==null&&!old)throw Error('Scope decision references an unknown prior quarantine');
  let kind=d.kind,reason=d.reason;
  // Fixed goals cannot silently resolve a previously quarantined requirement.
  if(old&&priorKind(old)==='goal-ambiguity'){
   kind='goal-ambiguity';reason+=' The same expectation was previously quarantined under these unchanged goals; it remains quarantined.';
  }
  // 'Explicit desired behavior' does not make an original-only difference a
  // candidate defect. Missing evidence for a genuine claimed violation is
  // different: kind none/actionable true reaches the engine's evidence retry.
  if(!d.actionable&&kind==='none')kind='baseline-defect';
  const f=final.findings[d.index];f.classification=kind==='none'?'explicit':kind==='out-of-scope'?'out-of-scope':'ambiguous';
  f.scopeJustification+='\n[SCOPE_V3]'+JSON.stringify({kind,reason,duplicateOf:d.duplicateOf,actionable:d.actionable});
 }
 return final;
}
