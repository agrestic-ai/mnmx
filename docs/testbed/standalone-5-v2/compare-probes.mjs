import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';import {join} from 'node:path';import {fileURLToPath} from 'node:url';
import {report} from '/tmp/agrestic-standalone5-v2-runtime/consumer/node_modules/@agrestic/harness/src/harness.mjs';
import {runCorpus} from '/tmp/agrestic-standalone5-v2-runtime/consumer/node_modules/@agrestic/harness/src/probes.mjs';
const name=process.argv[2];if(!['jq','ninja','memcached','kanboard','mermaid'].includes(name))throw Error('Specify a cohort project');
const root=fileURLToPath(new URL('.',import.meta.url)),run=join(root,'runs',name),state=report(run);
if(!['pass','exhausted'].includes(state.status))throw Error('Live sequence not finished');
const c=JSON.parse(readFileSync(join(run,'config.json'),'utf8')),out=join(root,'comparison/legacy-probes',name);if(existsSync(out))throw Error('Comparison output exists; preserve it');mkdirSync(out,{recursive:true});
const rows=[];
for(let n=0;n<3;n++){const prior=join(root,'../standalone-5/runs',name,'attempts',String(n),'freeze/complete.json'),candidate=JSON.parse(readFileSync(prior,'utf8')).result.candidate;
 const d=join(out,String(n));mkdirSync(d);const result=await runCorpus(run,c,state.acceptedProbes,candidate,d);writeFileSync(join(d,'result.json'),JSON.stringify(result,null,2)+'\n');rows.push({attempt:n,pass:result.results.filter(r=>r.status==='pass').length,total:result.results.length,results:result.results});}
writeFileSync(join(out,'summary.json'),JSON.stringify({project:name,purpose:'Retrospective common admitted corpus on unchanged historical candidates, never live feedback',probeIds:state.acceptedProbes.map(p=>p.id),rows},null,2)+'\n');console.log(name,rows.map(r=>({attempt:r.attempt,pass:r.pass,total:r.total})));
