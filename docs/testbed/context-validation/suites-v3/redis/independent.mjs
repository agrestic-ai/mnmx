import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const cases=JSON.parse(readFileSync(new URL('./independent-cases.json',import.meta.url)));
const argv=[fileURLToPath(new URL('./independent.py',import.meta.url)),process.env.REDIS_ORIGINAL?'original':'candidate',process.env.REDIS_ORIGINAL||process.argv[2],'--repeat','2',...cases.flatMap(c=>['--case',c.id])];
const raw=JSON.parse(execFileSync('python3',argv,{encoding:'utf8',timeout:150000,maxBuffer:8*1024*1024}));
console.log(JSON.stringify(cases.map(c=>{const r=raw.cases.find(x=>x.id===c.id);return {...c,status:!r?'infrastructure':r.trials.some(t=>t.status==='infrastructure')?'infrastructure':r.trials.every(t=>t.status==='pass')?'pass':'fail',details:r??'missing result'};}),null,2));
