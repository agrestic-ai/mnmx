import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, rm, access } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

const entry = join(resolve(process.argv[2]), 'index.mjs');
const data = await mkdtemp(join(tmpdir(), 'column-title-'));
let child, done, reservation;
let status = 'infrastructure', detail;
try {
  if (!(await access(entry).then(() => true, () => false))) {
    status = 'fail';
    detail = 'Missing index.mjs';
  } else {
    reservation = createServer();
    reservation.listen(0, '127.0.0.1');
    await once(reservation, 'listening');
    const {port} = reservation.address();
    await new Promise(resolve => reservation.close(resolve));
    child = spawn(process.execPath, [entry, '--port', String(port), '--data', data], {cwd:data, stdio:['ignore','ignore','inherit']});
    done = new Promise(resolve => { child.once('close', resolve); child.once('error', resolve); });
    const base = 'http://127.0.0.1:' + port;
    for (let i = 0; ; i++) {
      try {
        await (await fetch(base, {signal:AbortSignal.timeout(600)})).text();
        break;
      } catch (error) {
        if (i === 50 || child.exitCode !== null) throw error;
        await sleep(100);
      }
    }
    let id = 0;
    async function rpc(method, params) {
      const response = await fetch(base + '/jsonrpc.php', {
        method:'POST', signal:AbortSignal.timeout(2500),
        headers:{'content-type':'application/json', authorization:'Basic ' + Buffer.from('jsonrpc:agrestic-test-token').toString('base64')},
        body:JSON.stringify({jsonrpc:'2.0',id:++id,method,params}),
      });
      return response.json();
    }
    const project = await rpc('createProject', {name:'Column fixture',description:''});
    const project_id = Number(project.result);
    const columns = project_id > 0 ? await rpc('getColumns', {project_id}) : null;
    const column_id = Number(columns?.result?.[0]?.id);
    if (!(column_id > 0)) {
      status = 'fail';
      detail = JSON.stringify({project,columns});
    } else {
      const control = await rpc('updateColumn', {column_id,title:'Triage',task_limit:3,description:'Keep this'});
      const bad = await rpc('updateColumn', {column_id,task_limit:9,description:'Unexpected'});
      const after = await rpc('getColumns', {project_id});
      const column = Array.isArray(after.result) ? after.result.find(c => Number(c.id) === column_id) : null;
      status = control.result === true && bad.error && column?.title === 'Triage' && Number(column.task_limit) === 3 && column.description === 'Keep this' ? 'pass' : 'fail';
      detail = JSON.stringify({control,bad,column});
    }
  }
} catch (error) {
  detail = String(error);
} finally {
  if (reservation?.listening) await new Promise(resolve => reservation.close(resolve));
  if (child) {
    child.kill('SIGTERM');
    await Promise.race([done, sleep(1200, null, {ref:false})]);
    child.kill('SIGKILL');
    await done;
  }
  await rm(data,{recursive:true,force:true});
}
console.log(JSON.stringify({status,detail}));
