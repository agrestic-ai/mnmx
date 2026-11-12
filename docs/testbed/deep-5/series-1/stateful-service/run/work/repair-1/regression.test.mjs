import {test} from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {mkdtemp, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createServer} from './index.mjs';
test('split UTF-8 sequences survive creation, update and persistence', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'service-utf8-'));
  const file = join(dir, 'data.json');
  let server;
  const start = async () => { server = await createServer({file}); await new Promise((resolve, reject) => server.listen(0, '127.0.0.1', resolve).once('error', reject)); };
  const close = () => new Promise((resolve, reject) => server.close(e => e ? reject(e) : resolve()));
  const request = (method, path, body, headers = {}) => new Promise((resolve, reject) => {
    const req = http.request({host:'127.0.0.1',port:server.address().port,method,path,headers}, res => {const chunks=[]; res.on('data', c=>chunks.push(c)); res.on('end',()=>resolve({status:res.statusCode,body:JSON.parse(Buffer.concat(chunks))}));});
    req.on('error',reject);
    if (body) { const bytes=Buffer.from(JSON.stringify(body)); const pos=bytes.indexOf(Buffer.from('😀')); req.write(bytes.subarray(0,pos+1)); setImmediate(()=>{req.write(bytes.subarray(pos+1,pos+3)); setImmediate(()=>req.end(bytes.subarray(pos+3)));}); } else req.end();
  });
  try {
    await start();
    assert.deepEqual(await request('POST','/items',{id:'unicode',value:'😀'}),{status:201,body:{id:'unicode',value:'😀',version:1}});
    assert.deepEqual(await request('PUT','/items/unicode',{value:'😀 updated'},{'If-Match':'1'}),{status:200,body:{id:'unicode',value:'😀 updated',version:2}});
    await close(); await start();
    assert.deepEqual(await request('GET','/items/unicode'),{status:200,body:{id:'unicode',value:'😀 updated',version:2}});
  } finally { if(server?.listening) await close(); await rm(dir,{recursive:true,force:true}); }
});
