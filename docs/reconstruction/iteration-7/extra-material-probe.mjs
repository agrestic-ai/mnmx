// Separate material probe; not part of the pinned 27-case comparison.
import {pathToFileURL} from 'node:url';
import {join} from 'node:path';
const candidateRoot=process.argv[2];
if(!candidateRoot)throw new Error('Usage: node extra-material-probe.mjs /absolute/candidate-root');
const A=await import(pathToFileURL(join(candidateRoot,'dist/index.js')));
import {parameters as P} from '../shared-suite/suite.mjs';
const trust=new Map(),signer=A.credential('engine','2030-01-01T00:00:00Z'),runner=A.credential('runner:judge','2030-01-01T00:00:00Z');
A.trustKey(trust,signer,'engine');A.trustKey(trust,runner,'runner');
const judged=A.goal({id:P.goal,statement:P.statement,owner:'op:owner',nextReview:{at:'2027-01-01T00:00:00Z'},judge:{id:P.judge,model:'pinned',prompt:'judge rubric'},criteria:{prompt:P.criteria,scale:P.scale},hold:{min:0},measure:{from:P.measure,version:1,unit:'items',value:x=>x},target:P.target});
let now=P.now;const store=new A.MemoryStore(),engine=new A.Engine({goals:[judged],store,trust,signer,now:()=>now});
for(const [i,row] of P.rows.filter(r=>r.revision===P.revision).entries()){now=row.at;await engine.judgment({requestId:`extra-${i}`,goal:P.goal,actor:runner,why:'independent judge evaluation',subject:row.subject,score:row.score,judge:{id:P.judge,revision:P.revision},role:'judge',rationale:'Evidence and remaining gaps'});}
const analysis=await engine.series(P.goal,{judge:{id:P.judge,revision:P.revision}},{window:P.smooth,target:P.target,bound:judged.hold});
console.log(JSON.stringify({id:'X01',goals:['judges','series'],status:analysis.ratchet?'fail':'pass',requirement:'Judgments never gate and never ratchet',observation:{api:'Engine.judgment followed by Engine.series',signedRecords:(await store.records(P.goal)).length,selection:analysis.selection,ratchet:analysis.ratchet,smoothed:analysis.smoothed.map(p=>p.value)},classification:'Clear goal ignored; public goal-series analysis permits judgment ratchet'},null,2));
