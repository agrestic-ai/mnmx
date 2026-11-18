// Immutable compatibility overlay: never executes builders or reviewers.
import {readFileSync,writeFileSync,mkdirSync,cpSync,existsSync,readdirSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {manifest,verify} from '../../../packages/harness/src/storage.mjs';
const root=fileURLToPath(new URL('.',import.meta.url)),read=p=>JSON.parse(readFileSync(p,'utf8'));
const save=(p,x)=>writeFileSync(p,JSON.stringify(x,null,2)+'\n',{flag:'wx'});
const [name,mode,executionLabel]=process.argv.slice(2);if(!['kanboard','mermaid'].includes(name)||!['baseline','attempts'].includes(mode))throw Error('Usage: evaluate.mjs PROJECT baseline|attempts');
if(executionLabel&&!/^[a-zA-Z0-9_-]+$/.test(executionLabel))throw Error('Unsafe execution label');
const out=join(root,'diagnostics',name,executionLabel??mode);mkdirSync(out,{recursive:true});if(existsSync(join(out,'summary.json')))throw Error('Already evaluated');
const project=existsSync(join(root,'legacy-diagnostics-calibrated',name))?join(root,'legacy-diagnostics-calibrated',name):join(root,'legacy-diagnostics',name);
const config=read(join(project,'config.json')),checks=join(project,'checks'),checksIdentity=manifest(checks);
const targets=mode==='baseline'?[{id:'original',source:join(root,'projects',name,'original-adapter')}]:['round-1','round-2'].flatMap(round=>{
 const run=join(root,round,'runs',name);const status=read(join(run,'status.json'));if(!['pass','exhausted','interrupted'].includes(status.status))throw Error('Nonterminal source');
 return readdirSync(join(run,'attempts')).filter(n=>/^\d+$/.test(n)).sort((a,b)=>+a-+b).flatMap(n=>{const p=join(run,'attempts',n,'freeze/complete.json');if(!existsSync(p))return [];const f=read(p);verify(f.result.candidate,f.result.identity.files);return [{id:round+'-attempt-'+n,source:f.result.candidate,round,attempt:+n,rawStatus:status.status}];});
});
const summary=[];
for(const target of targets){const identity=manifest(target.source),rows=[];for(const split of ['visible','heldout'])for(const suite of config.checks[split]){
 const dir=join(out,target.id,split,suite.id);mkdirSync(dir,{recursive:true});const copy=join(dir,'target');cpSync(target.source,copy,{recursive:true});
 const command=suite.command.map(x=>x.replaceAll('{node}',process.execPath).replaceAll('{checks}',checks).replaceAll('{candidate}',copy));save(join(dir,'invocation.json'),{command,cwd:copy});
 const result=spawnSync(command[0],command.slice(1),{cwd:copy,encoding:'utf8',timeout:config.checkTimeoutMs,maxBuffer:16*1024*1024});
 writeFileSync(join(dir,'stdout.log'),result.stdout??'',{flag:'wx'});writeFileSync(join(dir,'stderr.log'),result.stderr??'',{flag:'wx'});save(join(dir,'exit.json'),{code:result.status,signal:result.signal,error:result.error?.message??null});
 verify(copy,identity);verify(target.source,identity);verify(checks,checksIdentity);
 if(result.status!==0||result.error)throw Error('Diagnostic suite failed: '+dir);
 const observed=JSON.parse(result.stdout),cases=read(join(checks,suite.cases));if(!Array.isArray(observed)||observed.length!==cases.length||new Set(observed.map(r=>r.id)).size!==cases.length)throw Error('Invalid result count');
 for(const c of cases){const r=observed.find(r=>r.id===c.id);if(!r||r.goalId!==c.goalId||r.entryId!==c.entryId||!['pass','fail','infrastructure'].includes(r.status))throw Error('Invalid result identity');rows.push({...r,split,suite:suite.id});}
 }
 const record={...target,identity,score:{pass:rows.filter(r=>r.status==='pass').length,total:rows.length,infrastructure:rows.filter(r=>r.status==='infrastructure').length},rows};
 if(mode==='baseline'){const expected=name==='kanboard'?['kanboard-visible-19','kanboard-heldout-19']:[];if(rows.some(r=>r.status!=='pass'&&!(r.status==='fail'&&expected.includes(r.id)))||expected.some(id=>!rows.some(r=>r.id===id&&r.status==='fail')))throw Error('Baseline does not qualify');record.qualified=true;}
 save(join(out,target.id,'summary.json'),record);summary.push(record);console.log(JSON.stringify({id:target.id,...record.score}));
}
save(join(out,'summary.json'),{project:name,mode,targets:summary,sourceInputsUnchanged:true,qualification:'Legacy shared-corpus diagnostics, not ledger acceptance or additional builder feedback.'});
