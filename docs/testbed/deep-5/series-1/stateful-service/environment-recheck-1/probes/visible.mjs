import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {resolve,join} from 'node:path';
import {readFile,mkdtemp,rename,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
const cases=JSON.parse(await readFile(new URL('./visible-cases.json',import.meta.url)));
let m,loadError;try{m=await import(pathToFileURL(join(resolve(process.argv[2]||'.'),'index.mjs')).href)}catch(e){loadError=e}

const prefix="alpha";
async function fixture(fn){const dir=await mkdtemp(join(tmpdir(),'deep-service-'));const file=join(dir,'data.json');let server;const open=async()=>{server=await m.createServer({file});await new Promise((a,b)=>{server.once('error',b);server.listen(0,'127.0.0.1',a)});return 'http://127.0.0.1:'+server.address().port};let base=await open();const req=async(method,path,body,headers={})=>{const r=await fetch(base+path,{method,headers:{'Content-Type':'application/json',...headers},...(body!==undefined?{body:typeof body==='string'?body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(3000)});assert.match(r.headers.get('content-type')||'',/application\/json/);return {status:r.status,body:await r.json()}};const restart=async()=>{await new Promise(a=>server.close(a));base=await open()};try{await fn({req,restart,dir,file})}finally{if(server?.listening){server.closeAllConnections?.();await new Promise(a=>server.close(a))}await rm(dir,{recursive:true,force:true});await rm(dir+'-moved',{recursive:true,force:true})}}
const item=(id=prefix,value={n:1})=>({id,value});
const tests={
empty:()=>fixture(async({req})=>{assert.deepEqual(await req('GET','/items'),{status:200,body:[]})}),
create:()=>fixture(async({req})=>{const a=item();assert.deepEqual(await req('POST','/items',a),{status:201,body:{...a,version:1}});assert.deepEqual(await req('GET','/items/'+a.id),{status:200,body:{...a,version:1}})}),
list:()=>fixture(async({req})=>{for(const id of ['z','A','b'])await req('POST','/items',item(id,[id,null]));assert.deepEqual((await req('GET','/items?x=1')).body,['A','b','z'].map(id=>({...item(id,[id,null]),version:1})))}),
update:()=>fixture(async({req})=>{await req('POST','/items',item());assert.equal((await req('PUT','/items/'+prefix,{value:2})).status,428);assert.equal((await req('PUT','/items/missing',{value:2},{'If-Match':'1'})).status,404);assert.deepEqual(await req('PUT','/items/'+prefix,{value:[2]},{'If-Match':'1'}),{status:200,body:{id:prefix,value:[2],version:2}});assert.equal((await req('PUT','/items/'+prefix,{value:9},{'If-Match':'1'})).status,412)}),
delete:()=>fixture(async({req})=>{await req('POST','/items',item());assert.equal((await req('DELETE','/items/'+prefix)).status,428);assert.equal((await req('DELETE','/items/'+prefix,undefined,{'If-Match':'2'})).status,412);assert.deepEqual(await req('DELETE','/items/'+prefix,undefined,{'If-Match':'1'}),{status:200,body:{...item(),version:1}});assert.equal((await req('GET','/items/'+prefix)).status,404)}),
idempotency:()=>fixture(async({req,restart})=>{const h={'Idempotency-Key':'key-'+prefix};const a={id:prefix,value:{b:2,a:1}};const original=await req('POST','/items',a,h);await req('PUT','/items/'+prefix,{value:0},{'If-Match':'1'});await restart();assert.deepEqual(await req('POST','/items',{value:{a:1,b:2},id:prefix},h),original);assert.equal((await req('POST','/items',item(prefix,3),h)).status,409)}),
conflict:()=>fixture(async({req})=>{await req('POST','/items',item());for(const [method,path,body,status] of [['POST','/items',item(),409],['POST','/items','{',400],['POST','/items',{id:'bad/id',value:1},400],['POST','/items',{id:'x'},400],['GET','/unknown',undefined,404]]){const r=await req(method,path,body);assert.equal(r.status,status);assert.equal(typeof r.body.error,'string');assert.ok(r.body.error.length)}assert.deepEqual((await req('GET','/items')).body,[{...item(),version:1}])}),
durable:()=>fixture(async({req,restart,file})=>{await req('POST','/items',item());await req('PUT','/items/'+prefix,{value:false},{'If-Match':'1'});assert.ok((await readFile(file)).length);await restart();assert.deepEqual((await req('GET','/items/'+prefix)).body,{id:prefix,value:false,version:2})}),
concurrent:()=>fixture(async({req})=>{await req('POST','/items',item());const r=await Promise.all([2,3,4,5].map(value=>req('PUT','/items/'+prefix,{value},{'If-Match':'1'})));assert.deepEqual(r.map(x=>x.status).sort(),[200,412,412,412]);const winner=r.find(x=>x.status===200).body;assert.deepEqual((await req('GET','/items/'+prefix)).body,winner);assert.equal((await req('PUT','/items/'+prefix,{value:6},{'If-Match':'2'})).body.version,3)}),
failure:()=>fixture(async({req,dir})=>{await req('POST','/items',item());await rename(dir,dir+'-moved');try{const r=await req('POST','/items',item('retry'),{'Idempotency-Key':'retry'});assert.equal(r.status,500);assert.equal(typeof r.body.error,'string');assert.deepEqual((await req('GET','/items')).body,[{...item(),version:1}])}finally{await rename(dir+'-moved',dir)}assert.equal((await req('POST','/items',item('retry'),{'Idempotency-Key':'retry'})).status,201)})
};

const out=[];
for(const c of cases){try{if(loadError)throw loadError; await tests[c.entryId]();out.push({...c,status:'pass',details:'Independent assertions passed.'})}catch(e){out.push({...c,status:'fail',details:String(e.stack||e)})}}
console.log(JSON.stringify(out,null,2));
