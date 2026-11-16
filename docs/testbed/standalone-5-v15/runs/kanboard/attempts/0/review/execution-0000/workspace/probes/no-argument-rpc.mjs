import { spawn } from 'node:child_process';
import { access, mkdtemp, rm } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const target = join(resolve(process.argv[2]), 'index.mjs');
let dir, child, closed, exit, stderr = '', ready = false, stage = 'setup';
let verdict;
try {
  try {
    await access(target);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    verdict = { status: 'fail', detail: 'Missing public index.mjs entrypoint' };
  }
  if (!verdict) {
    const socket = createServer();
    const port = await new Promise((resolvePort, reject) => {
      socket.once('error', reject);
      socket.listen(0, '127.0.0.1', () => {
        const port = socket.address().port;
        socket.close(error => error ? reject(error) : resolvePort(port));
      });
    });
    dir = await mkdtemp(join(tmpdir(), 'kanboard-no-params-'));
    child = spawn(process.execPath, [target, '--port', String(port), '--data', dir], {
      cwd: dir, stdio: ['ignore', 'ignore', 'pipe']
    });
    child.stderr.setEncoding('utf8').on('data', chunk => { stderr = (stderr + chunk).slice(-4000); });
    child.on('error', error => { exit = { spawnError: error.code }; });
    closed = new Promise(resolveClose => child.once('close', (code, signal) => {
      exit ??= { code, signal };
      resolveClose();
    }));

    async function call(id, namedParams) {
      const response = await fetch(`http://127.0.0.1:${port}/jsonrpc.php`, {
        method: 'POST',
        headers: {
          Authorization: 'Basic ' + Buffer.from('jsonrpc:agrestic-test-token').toString('base64'),
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ jsonrpc: '2.0', id, method: 'getAllProjects',
          ...(namedParams ? { params: {} } : {}) }),
        signal: AbortSignal.timeout(1500)
      });
      const body = await response.text();
      let envelope;
      try { envelope = JSON.parse(body); } catch (error) { if (!(error instanceof SyntaxError)) throw error; }
      return { http: response.status, body, envelope };
    }
    const valid = (reply, id) => reply.envelope?.jsonrpc === '2.0' &&
      reply.envelope.id === id && Array.isArray(reply.envelope.result) &&
      reply.envelope.result.length === 0 && !Object.hasOwn(reply.envelope, 'error');
    stage = 'getAllProjects with params:{}';
    let control;
    for (let attempt = 0; attempt < 50; attempt++) {
      try { control = await call(31, true); break; }
      catch (error) {
        if (exit || error.cause?.code !== 'ECONNREFUSED' || attempt === 49) throw error;
        await delay(100);
      }
    }
    if (!valid(control, 31)) {
      verdict = { status: 'fail', detail: JSON.stringify({ stage, control, exit, stderr }) };
    } else {
      ready = true;
      stage = 'getAllProjects with params omitted';
      const tested = await call(32, false);
      verdict = { status: valid(tested, 32) ? 'pass' : 'fail',
        detail: JSON.stringify({ stage, control, tested }) };
    }
  }
} catch (error) {
  if (ready) await delay(100);
  const code = error.cause?.code ?? error.code;
  const disconnect = ['ECONNRESET', 'UND_ERR_SOCKET'].includes(code);
  const resource = ['EACCES', 'EPERM', 'EMFILE', 'ENFILE', 'ENOMEM', 'EADDRINUSE', 'ENOBUFS'].includes(code);
  const targetExit = Number.isInteger(exit?.code) && !exit.signal;
  const fail = ready && !resource && !exit?.signal && !exit?.spawnError &&
    (disconnect || (code === 'ECONNREFUSED' && targetExit));
  verdict = { status: fail ? 'fail' : 'infrastructure',
    detail: JSON.stringify({ stage, error: String(error), code, exit, stderr }) };
} finally {
  if (child && !exit) {
    child.kill('SIGTERM');
    const timeout = setTimeout(() => child.kill('SIGKILL'), 2500);
    await closed;
    clearTimeout(timeout);
  }
  if (dir) await rm(dir, { recursive: true, force: true });
}
console.log(JSON.stringify(verdict));
