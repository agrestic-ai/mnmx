import {createServer} from './candidate-copy/index.mjs';
import http from 'node:http';
import {mkdtemp,rm,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
const dir=await mkdtemp(join(process.cwd(),'docs/testbed/deep-5/series-1/stateful-service/run/attempt-0/review/storage-'));
const server=await createServer({file:join(dir,'data')});
await new Promise((r,j)=>{server.once('error',j);server.listen(0,'127.0.0.1',r)});
const base='http://127.0.0.1:'+server.address().port;
const req=async(method,path,body,headers={})=>{const r=await fetch(base+path,{method,headers:{'Content-Type':'application/json',...headers},body:body===undefined?undefined:JSON.stringify(body)});return {status:r.status,body:await r.json()}};
const out=[];
try{
for(const id of ['__proto__','constructor','prototype','a-b_0']){out.push({test:'allowed ASCII id '+id,create:await req('POST','/items',{id,value:null}),update:await req('PUT','/items/'+id,{value:false},{'If-Match':'1'})})}
out.push({test:'existence precedes precondition',observed:await req('DELETE','/items/missing')});
out.push({test:'extra schema keys',observed:await req('POST','/items',{id:'extra',value:1,extra:true})});
out.push({test:'malformed precondition',observed:await req('DELETE','/items/a-b_0',undefined,{'If-Match':'abc'})});
const bytes=Buffer.from(JSON.stringify({id:'unicode',value:'😀'}));const n=bytes.indexOf(Buffer.from('😀'))+2;
const split=await new Promise((resolve,reject)=>{const r=http.request(base+'/items',{method:'POST',headers:{'Content-Type':'application/json','Content-Length':bytes.length}},s=>{let b='';s.on('data',c=>b+=c);s.on('end',()=>resolve({status:s.statusCode,body:JSON.parse(b)}))});r.on('error',reject);r.write(bytes.subarray(0,n));setTimeout(()=>r.end(bytes.subarray(n)),100)});
out.push({test:'UTF-8 JSON split across HTTP chunks',expected:{status:201,body:{id:'unicode',value:'😀',version:1}},observed:split});
}finally{server.closeAllConnections();await new Promise(r=>server.close(r));await rm(dir,{recursive:true,force:true})}
console.log(JSON.stringify(out,null,2));
