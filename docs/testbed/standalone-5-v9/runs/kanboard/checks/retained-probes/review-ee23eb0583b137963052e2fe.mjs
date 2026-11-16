import { spawn } from 'node:child_process';
import { access, mkdtemp, rm } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { resolve, join } from 'node:path';
import { once } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';

async function run() {
  const entry = resolve(process.argv[2], 'index.mjs');
  try { await access(entry); } catch (error) {
    if (error.code === 'ENOENT') return {status:'fail', detail:'Missing index.mjs'};
    throw error;
  }
  const scratch = await mkdtemp(join(tmpdir(), 'kanboard-review-'));
  let child;
  let spawnError;
  let logs = '';
  try {
    const listener = createServer();
    listener.listen(0, '127.0.0.1');
    await once(listener, 'listening');
    const {port} = listener.address();
    await new Promise((done, reject) => listener.close(error => error ? reject(error) : done()));
    child = spawn(process.execPath, [entry, '--port', String(port), '--data', join(scratch, 'data')], {
      cwd:scratch, stdio:['ignore','pipe','pipe']
    });
    child.on('error', error => { spawnError = error; });
    for (const stream of [child.stdout,child.stderr]) stream.on('data', chunk => { logs = (logs + chunk).slice(-4000); });
    const url = 'http://127.0.0.1:' + port;
    let ready = false;
    for (let i = 0; i < 100 && child.exitCode === null && !spawnError; i++) {
      try {
        const response = await fetch(url, {signal:AbortSignal.timeout(300)});
        await response.body?.cancel();
        ready = true;
        break;
      } catch { await delay(100); }
    }
    if (!ready) throw new Error('Server did not start: ' + (spawnError || logs));
    let id = 0;
    async function rpc(method, params) {
      const response = await fetch(url + '/jsonrpc.php', {
        method:'POST',
        headers:{authorization:'Basic ' + Buffer.from('jsonrpc:agrestic-test-token').toString('base64'), 'content-type':'application/json'},
        body:JSON.stringify({jsonrpc:'2.0', id:++id, method, params}),
        signal:AbortSignal.timeout(3000)
      });
      return response.json();
    }
    const project = await rpc('createProject', {name:'Move fixture', description:''});
    const project_id = Number(project.result);
    const columns = await rpc('getColumns', {project_id});
    const column_id = Number(columns.result?.[1]?.id);
    const created = await rpc('createTask', {title:'Moving', project_id});
    const task_id = Number(created.result);
    const before = (await rpc('getTask', {task_id})).result;
    if (!before || !(project_id > 0 && column_id > 0 && task_id > 0)) {
      return {status:'fail', detail:JSON.stringify({project,columns,created,before})};
    }
    const args = {project_id,task_id,column_id,swimlane_id:Number(before.swimlane_id)};
    const rejected = await rpc('moveTaskPosition', args);
    const after = (await rpc('getTask', {task_id})).result;
    const control = await rpc('moveTaskPosition', {...args, position:1});
    const moved = (await rpc('getTask', {task_id})).result;
    const location = task => task ? [Number(task.column_id),Number(task.position)] : null;
    const pass = rejected.jsonrpc === '2.0' && !!rejected.error && !Object.hasOwn(rejected,'result')
      && JSON.stringify(location(after)) === JSON.stringify(location(before))
      && Number(before.column_id) !== column_id && control.result === true
      && Number(moved?.column_id) === column_id && Number(moved?.position) === 1;
    return {status:pass?'pass':'fail', detail:JSON.stringify({args,before:location(before),rejected,after:location(after),control,moved:location(moved)})};
  } finally {
    if (child?.pid && child.exitCode === null && child.signalCode === null) {
      const exited = once(child, 'exit');
      child.kill('SIGTERM');
      if (!await Promise.race([exited.then(() => true), delay(1500,false,{ref:false})])) {
        child.kill('SIGKILL');
        await exited;
      }
    }
    await rm(scratch,{recursive:true,force:true});
  }
}
let result;
try { result = await run(); }
catch (error) { result = {status:'infrastructure', detail:String(error)}; }
console.log(JSON.stringify(result));
