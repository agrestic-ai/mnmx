import {verifyMeasurement} from './replay.mjs';
import {readFileSync,writeFileSync,readdirSync,existsSync} from 'node:fs';
import {join,resolve} from 'node:path';
const root=resolve(process.argv[2]||'docs/testbed/oss-20');
const read=p=>JSON.parse(readFileSync(p,'utf8'));
const count=results=>['pass','fail','inspection','unsupported','ambiguous','untested'].map(s=>{const n=results.filter(r=>r.status===s).length;return n?`${n} ${s}`:''}).filter(Boolean).join(', ');
const rows=[];
for(const name of readdirSync(join(root,'projects')).sort()) {
 const p=join(root,'projects',name),b=read(join(p,'evaluator/baseline.json')),rev=read(join(p,existsSync(join(p,'evaluator/revision.json'))?'evaluator/revision.json':'evaluator/original-revision.json'));
 const baseline=Array.isArray(b)?b:b.results;
 const cycles=readdirSync(p).filter(x=>/^iteration-\d+$/.test(x)).sort((a,b)=>Number(a.slice(10))-Number(b.slice(10))).map(c=>{
   const m=join(p,c,'measurement.json'),e=join(p,c,'evaluation/probe-results.json');
   let measurement=null,measurementError=null;
   if(existsSync(m)) { try { measurement=verifyMeasurement(join(p,c),read(m)); } catch(error) { measurementError=error.message; } }
   return {iteration:Number(c.slice(10)),measurement,measurementError,evaluation:existsSync(e)?read(e):null};
 });
 rows.push({name,revision:rev,baseline,cycles});
}
writeFileSync(join(root,'summary.json'),JSON.stringify(rows,null,2)+'\n');
let out='# Functional reconstruction results\n\n';
out+='Models: fresh `gpt-6.1-terra` builders and separate fresh `gpt-6.1-sol` evaluators. Builders share batch contexts of up to seven independent projects, with instruction-only isolation. Goals describe scoped functionality, not full upstream compatibility.\n\n';
out+='| Project | Original stable cases | Cycle | Rebuild stable cases | Extra probes | Agrestic hold |\n| --- | --- | --- | --- | --- | --- |\n';
for(const row of rows) for(const c of row.cycles) {
 const result=c.evaluation?(Array.isArray(c.evaluation)?c.evaluation:c.evaluation.results):null;
 out+=`| [${row.name}](projects/${row.name}/evaluator/feature-inventory.md) | ${count(row.baseline)} | ${c.iteration} | ${result?count(result):'Pending'} | ${c.measurement?Object.entries(c.measurement.extraCaseCounts||{}).map(([s,n])=>`${n} ${s}`).join(', '):'Pending'} | ${c.measurement?.verdict||(c.measurementError?'Stale — rerun gate':'Pending')} |\n`;
}
out+='\nStable cases compare the same IDs within a project. Counts across different projects are workload descriptions, not completeness percentages. Extra probes and qualitative judgments are recorded separately in each iteration’s evaluation. Engine holds reflect declared acceptance evidence; they do not establish that untested requirements are correct.\n\n';
out+='Run from the repository root:\n\n```sh\nnode --test scripts/testbed/replay.test.mjs\nnode scripts/testbed/report.mjs\n# Re-run a frozen iteration’s Agrestic gate after independently reproducing its evidence:\nnode scripts/testbed/replay.mjs gate docs/testbed/oss-20/projects/mitt 1\n```\n';
writeFileSync(join(root,'results.md'),out);
console.log(`Wrote ${rows.length}-project results.md and summary.json`);
