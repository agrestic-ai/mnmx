import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, rm, access } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

async function review() {
  const entry = resolve(process.argv[2], 'index.mjs');
  try { await access(entry); }
  catch (error) {
    if (error.code === 'ENOENT') return {status:'fail', detail:'Missing index.mjs'};
    throw error;
  }
  const scratch = await mkdtemp(join(tmpdir(), 'kanboard-column-'));
  let child, stopped;
  try {
    const socket = createServer();
    socket.listen(0, '127.0.0.1');
    await once(socket, 'listening');
    const {port} = socket.address();
    await new Promise((resolve, reject) => socket.close(error => error ? reject(error) : resolve()));
    child = spawn(process.execPath, [entry, '--port', String(port), '--data', join(scratch,'data')],
      {cwd:scratch, stdio:['ignore','ignore','inherit']});
    let launchError;
    child.on('error', error => { launchError = error; });
    stopped = new Promise(resolve => child.once('close', resolve));
    const base = 'http://127.0.0.1:' + port;
    const deadline = Date.now() + 10000;
    while (true) {
      if (launchError) throw launchError;
      if (child.exitCode !== null) throw Error('Server exited before readiness');
      try {
        const response = await fetch(base, {signal:AbortSignal.timeout(500)});
        await response.arrayBuffer();
        break;
      } catch (error) {
        if (Date.now() >= deadline) throw error;
        await delay(100);
      }
    }
    let id = 0;
    async function rpc(method, params) {
      const response = await fetch(base + '/jsonrpc.php', {
        method:'POST',
        headers:{'Content-Type':'application/json', Authorization:'Basic ' + Buffer.from('jsonrpc:agrestic-test-token').toString('base64')},
        body:JSON.stringify({jsonrpc:'2.0',id:++id,method,params}),
        signal:AbortSignal.timeout(2500)
      });
      const body = await response.text();
      try { return JSON.parse(body); }
      catch (error) {
        if (!(error instanceof SyntaxError)) throw error;
        return {httpStatus:response.status, body:body.slice(0,200)};
      }
    }
    const project = await rpc('createProject', {name:'Batch project'});
    const single = await rpc('getProjectById', {project_id:project.result});
    const calls = [
      {jsonrpc:'2.0', id:41, method:'getProjectById', params:{project_id:project.result}},
      {jsonrpc:'2.0', id:42, method:'getProjectByName', params:{name:'Batch project'}}
    ];
    const response = await fetch(base + '/jsonrpc.php', {
      method:'POST',
      headers:{'Content-Type':'application/json', Authorization:'Basic ' + Buffer.from('jsonrpc:agrestic-test-token').toString('base64')},
      body:JSON.stringify(calls),
      signal:AbortSignal.timeout(2500)
    });
    const raw = await response.text();
    let batch;
    try { batch = JSON.parse(raw); }
    catch (error) {
      if (!(error instanceof SyntaxError)) throw error;
      batch = raw.slice(0,200);
    }
    const control = Number(project.result) > 0 && single.result?.name === 'Batch project';
    const pass = control && Array.isArray(batch) && calls.every(call =>
      batch.some(result => result?.jsonrpc === '2.0' && result.id === call.id &&
        Number(result.result?.id) === Number(project.result) && result.result.name === 'Batch project'));
    return {status:pass?'pass':'fail', detail:JSON.stringify({projectId:project.result, singleName:single.result?.name,
      batch:Array.isArray(batch) ? batch.map(item => ({id:item?.id, projectId:item?.result?.id, name:item?.result?.name, error:item?.error})) : batch})};
  } finally {
    try {
      if (child?.pid) {
        child.kill('SIGTERM');
        const timer = setTimeout(() => child.kill('SIGKILL'), 2000);
        try { await stopped; } finally { clearTimeout(timer); }
      }
    } finally { await rm(scratch,{recursive:true,force:true}); }
  }
}
try { console.log(JSON.stringify(await review())); }
catch (error) { console.log(JSON.stringify({status:'infrastructure',detail:String(error.cause ?? error)})); }
