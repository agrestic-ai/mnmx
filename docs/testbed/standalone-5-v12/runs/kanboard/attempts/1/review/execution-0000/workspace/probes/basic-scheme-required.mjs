import { spawn } from 'node:child_process';
import { access, mkdtemp, rm } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

let child, scratch, exited, spawnError, stderr = '', stage = 'entrypoint';
let outcome;
const report = (status, evidence) => ({ status, detail: JSON.stringify({
  stage, ...evidence, child: exited ?? null, ...(evidence.error ? { stderr: stderr.slice(-2500) } : {})
}) });
try {
  const entry = resolve(process.argv[2], 'index.mjs');
  let missing = false;
  try { await access(entry); } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    missing = true;
    outcome = report('fail', { missing: 'index.mjs' });
  }
  if (!missing) {
    stage = 'loopback allocation';
    const socket = createServer();
    const port = await new Promise((ok, reject) => {
      socket.once('error', reject);
      socket.listen(0, '127.0.0.1', () => {
        const port = socket.address().port;
        socket.close(error => error ? reject(error) : ok(port));
      });
    });
    stage = 'startup';
    scratch = await mkdtemp(join(tmpdir(), 'kb-scheme-'));
    child = spawn(process.execPath, [entry, '--port', String(port), '--data', scratch],
      { cwd: scratch, stdio: ['ignore', 'ignore', 'pipe'] });
    const closed = new Promise(ok => child.once('close', (code, signal) => {
      exited = { code, signal };
      ok();
    }));
    child.once('error', error => { spawnError = error; });
    child.stderr.on('data', chunk => { stderr = (stderr + chunk).slice(-5000); });
    const url = 'http://127.0.0.1:' + port;
    const token = Buffer.from('jsonrpc:agrestic-test-token').toString('base64');
    async function rpc(id, authorization) {
      const response = await fetch(url + '/jsonrpc.php', {
        method: 'POST',
        headers: { authorization, 'content-type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', method: 'getAllProjects', id, params: {} }),
        signal: AbortSignal.timeout(3000)
      });
      const body = await response.text();
      let envelope;
      try { envelope = JSON.parse(body); } catch (error) {
        if (!(error instanceof SyntaxError)) throw error;
      }
      return { http: response.status, body, envelope };
    }
    let ready = false;
    try {
      for (let retry = 0; retry < 60 && !exited && !spawnError; retry++) {
        try {
          const response = await fetch(url, { signal: AbortSignal.timeout(300) });
          await response.body?.cancel();
          ready = true;
          break;
        } catch (error) {
          if (error.cause?.code !== 'ECONNREFUSED' && error.name !== 'TimeoutError') throw error;
          await delay(100);
        }
      }
      if (!ready) {
        outcome = report('infrastructure', { error: String(spawnError ?? 'Server did not become ready') });
      } else {
        stage = 'Basic positive control';
        const control = await rpc(41, 'Basic ' + token);
        if (control.envelope?.id !== 41 || control.envelope?.jsonrpc !== '2.0' ||
            !Array.isArray(control.envelope.result) || control.envelope.error) {
          outcome = report('fail', { control });
        } else {
          stage = 'Authorization header contains an encoded credential but no Basic scheme';
          try {
            const tested = await rpc(42, token);
            const denied = tested.envelope?.jsonrpc === '2.0' &&
              Number.isInteger(tested.envelope?.error?.code) &&
              !Object.hasOwn(tested.envelope, 'result');
            outcome = report(denied ? 'pass' : 'fail', { control, tested });
          } catch (error) {
            await delay(150);
            const code = error.cause?.code;
            const disconnected = ['ECONNRESET', 'EPIPE', 'UND_ERR_SOCKET'].includes(code);
            const ordinaryExit = exited && !exited.signal && !spawnError &&
              !/EADDRINUSE|EACCES|EPERM|ENOMEM|EMFILE|ENFILE/.test(stderr);
            const resourceError = ['EADDRINUSE', 'EACCES', 'EPERM', 'ENOMEM', 'EMFILE', 'ENFILE'].includes(code);
            const failure = !resourceError && !exited?.signal && (ordinaryExit || disconnected);
            outcome = report(failure ? 'fail' : 'infrastructure', { control, error: String(error), code });
          }
        }
      }
    } finally {
      if (!exited && child.pid) {
        child.kill('SIGTERM');
        const kill = setTimeout(() => child.kill('SIGKILL'), 2000);
        await closed;
        clearTimeout(kill);
      }
    }
  }
} catch (error) {
  outcome = report('infrastructure', { error: String(error), code: error.cause?.code ?? error.code });
} finally {
  if (scratch) {
    try { await rm(scratch, { recursive: true, force: true }); }
    catch (error) { outcome = report('infrastructure', { error: String(error), prior: outcome }); }
  }
  console.log(JSON.stringify(outcome));
}
