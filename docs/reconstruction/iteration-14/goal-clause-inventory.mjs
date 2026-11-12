import{readFileSync,readdirSync,writeFileSync}from'node:fs';import{join}from'node:path';import{createRequire}from'node:module';const[root,out]=process.argv.slice(2),ts=createRequire(join(root,'package.json'))('typescript'),entries=[];const literal=n=>ts.isStringLiteral(n)||ts.isNoSubstitutionTemplateLiteral(n)?n.text:ts.isBinaryExpression(n)&&n.operatorToken.kind===ts.SyntaxKind.PlusToken?literal(n.left)+literal(n.right):undefined;
for (const file of readdirSync(join(root,'goals')).filter(x=>x.endsWith('.ts'))) {
 const text=readFileSync(join(root,'goals',file),'utf8');
 const sf=ts.createSourceFile(file,text,ts.ScriptTarget.Latest,true);
 function visit(n) {
  if(ts.isObjectLiteralExpression(n)) {
   const prop=name=>n.properties.find(x=>ts.isPropertyAssignment(x)&&x.name.getText(sf).replaceAll('"','').replaceAll("'",'')===name);
   const id=prop('id'),accept=prop('acceptance');
   if(id&&accept&&ts.isObjectLiteralExpression(accept.initializer)) {
    const goal=literal(id.initializer);
    if(goal) for(const p of accept.initializer.properties) {
     if(!ts.isPropertyAssignment(p))continue;
     const entry=p.name.getText(sf).replaceAll('"','').replaceAll("'",''),condition=literal(p.initializer);
     if(condition)entries.push({tag:goal+'#'+entry,goalFile:file,line:sf.getLineAndCharacterOfPosition(p.getStart(sf)).line+1,condition,clauses:condition.split(/(?<=[.;])\s+(?=[A-Z])/).map(condition=>({condition,status:'untested',runtimeTests:[],assertions:[],mutation:null}))});
    }
   }
  }
  ts.forEachChild(n,visit);
 }
 visit(sf);
}
const expand={
'records#shape':['previous chain link','record kind','request id','goal','workspace head after land','checked lock','actor','agent accountable person','serves','why','read input hashes','every measure result','signature'],
'records#signing':['actor signs every record','engine co-signs every record','record names appending engine','keys bound to identity','agent can use session key without long-lived secret'],
'records#chain-verified':['end-to-end previous links','actor signatures','engine signatures','missing record detection','reordered record detection','duplicate record detection','altered record detection','single append unbroken chain','batch append unbroken chain'],
'records#verify-on-read':['verify every link before belief','verify actor signature before belief','verify engine signature before belief','trust-ring authority','new tip verifies only new suffix','nonextending chain error','invalid chain never returned as view'],
'submit#one-write':['workspace head atomic','every target record atomic','completed claim release atomic','admitted inputs atomic','conflict leaves every authoritative component unchanged','write failure leaves every authoritative component unchanged'],
'git.truth#one-append':['at most one append per chain','independently valid same-old-tip pair refused','invalid memory write preserves all chains','invalid memory write preserves claims','invalid memory write preserves heads','invalid Git write preserves all chains','invalid Git write preserves claims','invalid Git write preserves heads','competing same-tip writes exactly one winner'],
'series#judge-revisions':['judge identity includes revision','series revision separation','smoothing revision separation','noise revision separation','trend revision separation','forecast revision separation','calibration revision separation'],
'series#workspace-less':['workspace-less goal own records','workspace-less goal own judgments','governed workspace measured-bound records','unrelated workspace exclusion'],
'judges#snapshot':['historical statement snapshot','historical acceptance snapshot','historical criteria snapshot','later definition edits cannot relabel old score'],
'submit#retry-concurrent':['workspace head movement forces fresh snapshot','record tip movement forces fresh snapshot','remeasure all obligations','bounded retries','exhaustion explicit retryable conflict','exhaustion no own authoritative changes','never reuse verdict for changed candidate'],
'goal.unit#typed-facets':['quantity hold threshold typing','check hold choice typing','approval hold typing','target needs quantity typing','judge needs criteria typing','each mismatch refuses at runtime','each mismatch fails typecheck'],
'submit#rejected':['nonland submit gets reject record','reject retains measure results','reject retains stopping blocks'],
'claims#release':['live holder can release','other live actor refused','any actor can release expired','checkpoints retained','ref delete checks unchanged claim','unfinished work never lands'],
'signals#rollup':['transitive stalled rollup','transitive drifting rollup','transitive overdue rollup','transitive latest-state failing rollup','transitive open-override rollup','statement-only parent sees serving work'],
'graph#acyclic':['serves self-cycle refused','serves long-cycle refused','governs self-cycle refused','governs long-cycle refused','cycle error names involved goals','missing serves target refused','missing governs target refused','oppositely directed different relations allowed'],
'inputs.attested#attesters':['trusted runner artifact admission','named person approval admission','submitting actor cannot attest other inputs','accountable person cannot attest other inputs','own approval exception admitted'],
'inputs.attested#unknown':['missing input unknown','wrong-subject input unknown','unverifiable input unknown'],
'judges#evaluation':['exact subject stored','allowed score stored','out-of-scale score refused','rationale stored'],
'judges#identity':['judge id and revision identity','another judge refused','missing revision refused'],
'submit#check-preview':['same-request/snapshot agreement','override expiry accounted','repair-only freeze accounted','claim authority accounted','no records written','no refs written'],
};for(const e of entries)if(expand[e.tag])e.clauses=expand[e.tag].map(aspect=>({condition:aspect,sourceCondition:e.condition,status:'untested',runtimeTests:[],assertions:[],mutation:null}));writeFileSync(out,JSON.stringify({note:'Expanded goal-only inventory. Full original condition retained; critical compound entries split into falsifiable aspects. No causal completeness asserted. External pilot entries separately scoped.',entries},null,2));
