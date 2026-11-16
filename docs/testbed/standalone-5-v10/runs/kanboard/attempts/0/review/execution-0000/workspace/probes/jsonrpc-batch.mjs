import { spawn } from 'node:child_process';
import { access, mkdtemp, rm } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

async function review() {
  const entry = resolve(process.argv[2], 'index.mjs');
  try { await access(entry); }
  catch (error) {
    if (error.code === 'ENOENT') return { status: 'fail', detail: 'Missing public index.mjs entrypoint' };
    throw error;
  }
  const temporary = await mkdtemp(join(tmpdir(), 'kanboard-batch-'));
  let child, stopped, startupError;
  try {
    const socket = createServer();
    await new Promise((resolve, reject) => socket.once('error', reject).listen(0, '127.0.0.1', resolve));
    const { port } = socket.address();
    await new Promise(resolve => socket.close(resolve));
    const url = 'http://127.0.0.1:' + port;
    child = spawn(process.execPath, [entry, '--port', String(port), '--data', temporary], {
      cwd: temporary, stdio: ['ignore', process.stderr, process.stderr]
    });
    stopped = new Promise(resolve => {
      child.once('error', error => { startupError = error; resolve(); });
      child.once('exit', resolve);
    });
    let ready = false;
    for (let attempt = 0; attempt < 50 && child.exitCode === null && !startupError; attempt++) {
      if (await fetch(url, { signal: AbortSignal.timeout(300) }).then(() => true, () => false)) {
        ready = true;
        break;
      }
      await delay(100);
    }
    if (!ready) return { status: 'infrastructure', detail: String(startupError ?? 'Server did not become reachable') };
    async function rpc(body) {
      const response = await fetch(url + '/jsonrpc.php', {
        method: 'POST',
        headers: {
          Authorization: 'Basic ' + Buffer.from('jsonrpc:agrestic-test-token').toString('base64'),
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(3000)
      });
      const text = await response.text();
      try { return JSON.parse(text); }
      catch { return { httpStatus: response.status, body: text.slice(0, 200) }; }
    }
    const request = (id, method, params) => ({ jsonrpc: '2.0', id, method, params });
    const name = 'Batch fixture';
    const created = await rpc(request(10, 'createProject', { name, description: 'Batch control' }));
    const project_id = Number(created?.result);
    if (created?.id !== 10 || !Number.isInteger(project_id) || project_id < 1) {
      return { status: 'fail', detail: 'Project setup returned ' + JSON.stringify(created) };
    }
    const hasProject = project => Number(project?.id) === project_id && project.name === name;
    const byId = request(11, 'getProjectById', { project_id });
    const byName = request('lookup-name', 'getProjectByName', { name });
    const matches = (response, expected) => response?.jsonrpc === '2.0' &&
      response.id === expected.id && !Object.hasOwn(response, 'error') && hasProject(response.result);
    const controls = [await rpc(byId), await rpc(byName)];
    if (!matches(controls[0], byId) || !matches(controls[1], byName)) {
      return { status: 'fail', detail: 'Individual lookup controls returned ' + JSON.stringify(controls) };
    }
    const response = await rpc([byId, byName]);
    const pass = Array.isArray(response) && response.length === 2 &&
      [byId, byName].every(call => response.some(item => matches(item, call)));
    return {
      status: pass ? 'pass' : 'fail',
      detail: 'Both individual lookups returned the fixture. Same requests in one batch returned ' +
        JSON.stringify(Array.isArray(response) ? response.map(item => ({
          id: item?.id, jsonrpc: item?.jsonrpc, project: item?.result?.name, error: item?.error
        })) : response)
    };
  } finally {
    if (child) {
      child.kill('SIGTERM');
      const timeout = setTimeout(() => child.kill('SIGKILL'), 1500);
      await stopped;
      clearTimeout(timeout);
    }
    await rm(temporary, { recursive: true, force: true });
  }
}
try { console.log(JSON.stringify(await review())); }
catch (error) {
  console.log(JSON.stringify({ status: 'infrastructure', detail: String(error) }));
}
