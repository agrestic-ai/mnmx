import {readFile,mkdtemp,mkdir,writeFile,rm,access} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import path from 'node:path';
export async function run(casesURL,candidate){
 const cases=JSON.parse(await readFile(casesURL,'utf8')); const results=[];
 const root=candidate&&path.resolve(candidate); const original=process.env.RG_ORIGINAL;
 for(const c of cases){let dir; const row={id:c.id,goalId:c.goalId,entryId:c.entryId,status:'pass',details:[]};
 try {if(!original){if(!root)throw Error('candidate directory required');try{await access(path.join(root,'index.mjs'));}catch(error){if(['ENOENT','EACCES','EPERM'].includes(error.code))error.candidateFailure=true;throw error;}}
 dir=await mkdtemp(path.join(tmpdir(),'rg-case-'));
 for(const [f,v] of Object.entries(c.files)){await mkdir(path.dirname(path.join(dir,f)),{recursive:true});await writeFile(path.join(dir,f),v);}
 for(const test of [c,...(c.extra||[])]){
 const args=['--color','never','--no-heading','--no-config','--no-ignore-global','--no-ignore-parent','--no-mmap',...test.args];
 const env={...process.env,RIPGREP_CONFIG_PATH:'',LC_ALL:'C.UTF-8'};
 const r=spawnSync(original||process.execPath,original?args:[path.join(root,'index.mjs'),...args],{cwd:dir,input:test.stdin??'',encoding:'utf8',timeout:6000,maxBuffer:1024*1024,env});
 if(r.error){row.status=['ETIMEDOUT','ENOBUFS'].includes(r.error.code)?'fail':'infrastructure';row.details.push({args,error:String(r.error)});continue;}
 const ok=r.status===test.code&&r.stdout===test.stdout&&(test.error?r.stderr.length>0:r.stderr==='');
 if(!ok)row.status='fail';row.details.push({args,status:r.status,stdout:r.stdout,stderr:r.stderr,expected:{status:test.code,stdout:test.stdout,stderr:test.error?'nonempty':''},pass:ok});
 }
 }catch(error){row.status=error.candidateFailure?'fail':'infrastructure';row.details.push({error:String(error)});}finally{if(dir)await rm(dir,{recursive:true,force:true});}
 results.push(row);
 }
 console.log(JSON.stringify(results,null,2));
}
