import { spawn } from 'node:child_process';
import { access, mkdtemp, rm } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

let directory, child, exit, done, spawnError, stage = 'setup', stderr = '';
let healthy = false;
const output = (status, evidence) => ({ status, detail: JSON.stringify({ stage, ...evidence }) });
let result;
try {
  const entry = resolve(process.argv[2], 'index.mjs');
  try {
    await access(entry);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    result = output('fail', { missing: 'index.mjs' });
  }
  if (!result) {
    directory = await mkdtemp(join(tmpdir(), 'kanboard-notification-'));
    const socket = createServer();
    await new Promise((resolve, reject) => socket.once('error', reject).listen(0, '127.0.0.1', resolve));
    const { port } = socket.address();
    await new Promise((resolve, reject) => socket.close(error => error ? reject(error) : resolve()));
    child = spawn(process.execPath, [entry, '--port', String(port), '--data', directory],
      { cwd: directory, stdio: ['ignore', 'ignore', 'pipe'] });
    child.stderr.on('data', chunk => { stderr = (stderr + chunk).slice(-4000); });
    done = new Promise(resolve => {
      child.once('error', error => { spawnError = error.code; });
      child.once('close', (code, signal) => { exit = { code, signal }; resolve(); });
    });
    const url = 'http://127.0.0.1:' + port;
    const authorization = 'Basic ' + Buffer.from('jsonrpc:agrestic-test-token').toString('base64');
    async function request(id) {
      const response = await fetch(url + '/jsonrpc.php', {
        method: 'POST', headers: { authorization, 'content-type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', method: 'getAllProjects', params: {}, id }),
        signal: AbortSignal.timeout(2500),
      });
      return { status: response.status, body: await response.text() };
    }
    stage = 'startup';
    const deadline = Date.now() + 8000;
    while (true) {
      try {
        await fetch(url, { signal: AbortSignal.timeout(500) }).then(response => response.text());
        break;
      } catch (error) {
        if (exit || Date.now() >= deadline || error.cause?.code !== 'ECONNREFUSED') throw error;
        await delay(75);
      }
    }
    stage = 'positive control with id 41';
    const control = await request(41);
    let envelope;
    try { envelope = JSON.parse(control.body); } catch {}
    healthy = envelope?.jsonrpc === '2.0' && envelope.id === 41 && Array.isArray(envelope.result);
    if (!healthy) {
      result = output('fail', { control });
    } else {
      stage = 'same authenticated call with id omitted';
      const notification = await request();
      result = output(notification.body.length === 0 ? 'pass' : 'fail', { control, notification });
    }
  }
} catch (error) {
  if (child) await delay(100);
  const code = error.cause?.code ?? error.code;
  const disconnected = ['UND_ERR_SOCKET', 'ECONNRESET', 'EPIPE'].includes(code);
  const exited = exit && !exit.signal && Number.isInteger(exit.code);
  const resourceFailure = /EADDRINUSE|EACCES|EPERM|EMFILE|ENFILE|ENOBUFS|ENOMEM/.test(stderr + ' ' + code);
  // A notification itself requires no JSON-RPC response. Only an observed
  // process exit can distinguish a crash from a connection closing silently.
  result = output(healthy && exited && !resourceFailure && !spawnError &&
    (disconnected || code === 'ECONNREFUSED') ? 'fail' : 'infrastructure',
    { error: String(error), code, spawnError, exit, stderr });
} finally {
  if (child && !exit) {
    child.kill('SIGTERM');
    const timer = setTimeout(() => child.kill('SIGKILL'), 2500);
    await done;
    clearTimeout(timer);
  }
  if (directory) await rm(directory, { recursive: true, force: true });
}
console.log(JSON.stringify(result));
