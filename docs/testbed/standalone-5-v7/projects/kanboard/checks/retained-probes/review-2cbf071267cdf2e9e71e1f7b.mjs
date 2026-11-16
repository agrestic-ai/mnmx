import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { access, mkdtemp, rm } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

async function freePort() {
  const socket = createServer();
  try {
    socket.listen(0, '127.0.0.1');
    await once(socket, 'listening');
    return socket.address().port;
  } finally {
    if (socket.listening) await new Promise(resolve => socket.close(resolve));
  }
}

async function review(target) {
  const entry = resolve(target, 'index.mjs');
  try { await access(entry); } catch (error) {
    if (error.code === 'ENOENT') return { status: 'fail', detail: 'Missing index.mjs' };
    throw error;
  }
  const port = await freePort();
  const data = await mkdtemp(join(tmpdir(), 'kb-basic-case-'));
  let child;
  let stopped;
  let diagnostic = '';
  try {
    child = spawn(process.execPath, [entry, '--port', String(port), '--data', data],
      { cwd: data, stdio: ['ignore', 'ignore', 'pipe'] });
    stopped = new Promise(resolve => {
      child.once('exit', resolve);
      child.once('error', error => { diagnostic += error.message; resolve(); });
    });
    child.stderr.on('data', chunk => { diagnostic = (diagnostic + chunk).slice(-2000); });
    const base = 'http://127.0.0.1:' + port;
    let ready = false;
    for (let attempt = 0; attempt < 80 && child.exitCode === null; attempt++) {
      try {
        const response = await fetch(base, { signal: AbortSignal.timeout(250) });
        await response.body?.cancel();
        ready = true;
        break;
      } catch (error) {
        if (!(error instanceof TypeError) && error.name !== 'TimeoutError') throw error;
        await delay(100);
      }
    }
    if (!ready) {
      const status = child.exitCode !== null && !/EADDRINUSE|bind|permission|ENOENT/i.test(diagnostic)
        ? 'fail' : 'infrastructure';
      return { status, detail: 'Adapter did not start. ' + diagnostic };
    }
    async function getProjects(scheme, id) {
      const response = await fetch(base + '/jsonrpc.php', {
        method: 'POST',
        headers: {
          Authorization: scheme + ' ' + Buffer.from('jsonrpc:agrestic-test-token').toString('base64'),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ jsonrpc: '2.0', id, method: 'getAllProjects', params: {} }),
        signal: AbortSignal.timeout(2500),
      });
      const body = await response.text();
      try { return JSON.parse(body); } catch { return { httpStatus: response.status, body: body.slice(0, 200) }; }
    }
    const control = await getProjects('Basic', 101);
    const lowercase = await getProjects('basic', 102);
    const accepts = (result, id) => result?.id === id && Array.isArray(result.result) && !result.error;
    const pass = accepts(control, 101) && accepts(lowercase, 102)
      && JSON.stringify(control.result) === JSON.stringify(lowercase.result);
    return { status: pass ? 'pass' : 'fail',
      detail: 'Basic response ' + JSON.stringify(control) + ', basic response ' + JSON.stringify(lowercase) };
  } finally {
    if (child) {
      child.kill('SIGTERM');
      const timer = setTimeout(() => child.kill('SIGKILL'), 1500);
      await stopped;
      clearTimeout(timer);
    }
    await rm(data, { recursive: true, force: true });
  }
}

let result;
try { result = await review(process.argv[2]); } catch (error) {
  result = { status: 'infrastructure', detail: String(error) };
}
console.log(JSON.stringify(result));
