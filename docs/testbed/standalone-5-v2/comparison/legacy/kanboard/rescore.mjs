import {mkdtemp,cp,readFile,writeFile,rm,mkdir} from 'node:fs/promises';
import {join,resolve,dirname} from 'node:path';import {tmpdir} from 'node:os';import {fileURLToPath} from 'node:url';import {spawn} from 'node:child_process';import {createHash} from 'node:crypto';
const output=fileURLToPath(new URL('.',import.meta.url));const repo=resolve(output,'../../../../../..');const project=process.argv[2]||'kanboard';
const target=join(repo,'docs/testbed/standalone-5-v2/comparison/legacy',project);await mkdir(target,{recursive:true});
const rows=[];
for(let attempt=0;attempt<3;attempt++)for(const split of ['visible','heldout']){
 const source=join(repo,'docs/testbed/standalone-5/runs',project,'attempts',String(attempt),'freeze/execution-0000/candidate');
 const temp=await mkdtemp(join(tmpdir(),`agrestic-v1-${project}-${attempt}-`));const copy=join(temp,'candidate');await cp(source,copy,{recursive:true});
 const prefix=join(target,`attempt-${attempt}-${split}`),script=join(repo,'docs/testbed/standalone-5-v2/projects',project,'checks',split+'.mjs');
 const command=[process.execPath,script,copy];const start=new Date().toISOString();
 const result=await new Promise(resolve=>{const child=spawn(command[0],command.slice(1),{cwd:temp,env:process.env,stdio:['ignore','pipe','pipe']});let stdout='',stderr='',timeout=false;child.stdout.on('data',x=>stdout+=x);child.stderr.on('data',x=>stderr+=x);const timer=setTimeout(()=>{timeout=true;child.kill('SIGTERM');setTimeout(()=>child.kill('SIGKILL'),3000).unref()},180000);child.on('error',e=>stderr+=String(e));child.on('close',(code,signal)=>{clearTimeout(timer);resolve({code,signal,timeout,stdout,stderr});});});
 await writeFile(prefix+'.stdout.log',result.stdout);await writeFile(prefix+'.stderr.log',result.stderr);
 let results=null,parseError=null;try{results=JSON.parse(result.stdout);if(!Array.isArray(results))throw Error('Non-array results')}catch(e){parseError=String(e)}
 const metadata={project,attempt,split,source,temporaryCopy:copy,command,start,end:new Date().toISOString(),exitCode:result.code,signal:result.signal,timeout:result.timeout,parseError};
 await writeFile(prefix+'.execution.json',JSON.stringify(metadata,null,2)+'\n');if(results)await writeFile(prefix+'.results.json',JSON.stringify(results,null,2)+'\n');
 rows.push({...metadata,passed:results?.filter(x=>x.status==='pass').length??0,total:results?.length??0,failures:results?.filter(x=>x.status!=='pass').map(x=>({id:x.id,status:x.status,detail:x.detail}))??[]});
 await rm(temp,{recursive:true,force:true});console.log(project,attempt,split,rows.at(-1).passed,rows.at(-1).total,result.code);
}
const transitions=[];for(const split of ['visible','heldout'])for(let attempt=1;attempt<3;attempt++){
 const a=JSON.parse(await readFile(join(target,`attempt-${attempt-1}-${split}.results.json`))),b=JSON.parse(await readFile(join(target,`attempt-${attempt}-${split}.results.json`)));
 transitions.push({split,from:attempt-1,to:attempt,fixed:b.filter(x=>x.status==='pass'&&a.find(y=>y.id===x.id)?.status!=='pass').map(x=>x.id),regressed:b.filter(x=>x.status!=='pass'&&a.find(y=>y.id===x.id)?.status==='pass').map(x=>x.id)});
}
await writeFile(join(target,'summary.json'),JSON.stringify({purpose:'Post-run v1 frozen candidates rescored against frozen v2 suites; excluded from live feedback and original scores',rows,transitions},null,2)+'\n');
