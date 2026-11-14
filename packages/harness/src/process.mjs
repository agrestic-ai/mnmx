import {spawn} from 'node:child_process';
import {writeFileSync,appendFileSync} from 'node:fs';
import {join} from 'node:path';
import {hostname} from 'node:os';
import {save} from './storage.mjs';
export function argv(template,values){if(!Array.isArray(template)||!template.length||template.some(x=>typeof x!=='string'||!x))throw Error('Expected a nonempty command argv array');return template.map(x=>Object.entries(values).reduce((s,[k,v])=>s.replaceAll('{'+k+'}',v),x));}
export async function execute(command,{cwd,dir,timeoutMs,input=''}){
 const stdoutChunks=[],stderrChunks=[];let bytes=0,error=null;
 const stdoutPath=join(dir,'stdout.log'),stderrPath=join(dir,'stderr.log');writeFileSync(stdoutPath,'',{flag:'wx'});writeFileSync(stderrPath,'',{flag:'wx'});
 save(join(dir,'invocation.json'),{command,cwd,started:new Date().toISOString()});
 const result=await new Promise(done=>{
  const child=spawn(command[0],command.slice(1),{cwd,stdio:['pipe','pipe','pipe'],detached:process.platform!=='win32'});
  const stop=()=>{try{if(process.platform!=='win32')process.kill(-child.pid,'SIGKILL');else child.kill('SIGKILL');}catch{}};
  const interrupt=()=>{error='interrupted';stop();};
  process.on('SIGINT',interrupt);process.on('SIGTERM',interrupt);
  const timer=setTimeout(()=>{error='timeout';stop();},timeoutMs);
  if(child.pid)save(join(dir,'process.json'),{pid:child.pid,host:hostname()});
  child.stdin.on('error',()=>{});child.stdin.end(input);
  const collect=(stream,data)=>{appendFileSync(stream==='stdout'?stdoutPath:stderrPath,data);(stream==='stdout'?stdoutChunks:stderrChunks).push(data);bytes+=data.length;if(bytes>16*1024*1024){error='output-limit';stop();}};
  child.stdout.on('data',x=>collect('stdout',x));child.stderr.on('data',x=>collect('stderr',x));
  child.on('error',e=>{error=e.message;});
  child.on('close',(code,signal)=>{clearTimeout(timer);process.removeListener('SIGINT',interrupt);process.removeListener('SIGTERM',interrupt);done({code,signal,error,finished:new Date().toISOString()});});
 });
 save(join(dir,'exit.json'),result);
 if(result.error||result.code!==0)throw Error(`Process failed: ${result.error??result.code}; evidence: ${dir}`);
 return Buffer.concat(stdoutChunks).toString('utf8');
}
