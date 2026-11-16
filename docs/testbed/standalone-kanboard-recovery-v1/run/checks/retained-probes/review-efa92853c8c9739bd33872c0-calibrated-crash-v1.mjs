import { spawn } from 'node:child_process';
import { access, mkdtemp, rm } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const outcome = (status, detail) => ({status, detail});
async function run() {
  const entry = resolve(process.argv[2], 'index.mjs');
  try { await access(entry); }
  catch (error) {
    if (error.code === 'ENOENT') return outcome('fail', 'Missing index.mjs');
    throw error;
  }
  const socket = createServer();
  const port = await new Promise((resolve, reject) => {
    socket.once('error', reject);
    socket.listen(0, '127.0.0.1', () => resolve(socket.address().port));
  });
  await new Promise(resolve => socket.close(resolve));
  const dir = await mkdtemp(join(tmpdir(), 'kanboard-null-rpc-'));
  let child, exited;
  try {
    child = spawn(process.execPath, [entry, '--port', String(port), '--data', join(dir, 'data')], {
      cwd: dir, stdio: ['ignore', 'ignore', 'inherit']
    });
    exited = new Promise(resolve => {
      child.once('error', error => resolve({error}));
      child.once('exit', (code, signal) => resolve({code, signal}));
    });
    async function call(body) {
      const response = await fetch('http://127.0.0.1:' + port + '/jsonrpc.php', {
        method: 'POST', signal: AbortSignal.timeout(1500),
        headers: {
          'content-type': 'application/json',
          authorization: 'Basic ' + Buffer.from('jsonrpc:agrestic-test-token').toString('base64')
        },
        body: JSON.stringify(body)
      });
      const raw = await response.text();
      let json;
      try { json = JSON.parse(raw); } catch (error) {
        if (!(error instanceof SyntaxError)) throw error;
      }
      return {http: response.status, raw, json};
    }
    const control = {jsonrpc: '2.0', id: 71, method: 'getAllProjects', params: {}};
    let good;
    const deadline = Date.now() + 8000;
    while (Date.now() < deadline && child.exitCode === null && child.signalCode === null) {
      try { good = await call(control); break; }
      catch (error) {
        if (error.cause?.code !== 'ECONNREFUSED') throw error;
        await delay(100);
      }
    }
    if (!good) return outcome('infrastructure', 'Target did not become reachable on loopback');
    if (good.json?.jsonrpc !== '2.0' || good.json?.id !== 71 || !Array.isArray(good.json?.result)) {
      return outcome('fail', 'Authenticated control response: ' + good.raw.slice(0, 500));
    }
    let invalid;
    try { invalid = await call(null); }
    catch (error) {
      // A valid authenticated control already established this target's endpoint.
      // Only classify response loss or an ordinary process exit as behavioral failure;
      // permission/resource/tool failures and unknown errors remain infrastructure.
      const stopped = await Promise.race([exited, delay(100).then(() => null)]);
      const codes = [error.code, error.cause?.code, stopped?.error?.code].filter(Boolean);
      const environment = ['EACCES', 'EPERM', 'EADDRINUSE', 'EADDRNOTAVAIL', 'EMFILE',
        'ENFILE', 'ENOMEM', 'ENOSPC', 'ENOENT', 'EAI_AGAIN', 'ENOTFOUND'];
      const transportLoss = ['ECONNRESET', 'ECONNREFUSED', 'EPIPE', 'UND_ERR_SOCKET'];
      const environmental = codes.some(code => environment.includes(code)) || !!stopped?.signal;
      const targetFailure = !environmental && (codes.some(code => transportLoss.includes(code)) ||
        (Number.isInteger(stopped?.code) && !stopped?.error));
      return outcome(targetFailure ? 'fail' : 'infrastructure',
        'Authenticated control succeeded; POST body null produced no JSON-RPC response. ' +
        JSON.stringify({message: error.message, codes, childExit: stopped &&
          {code: stopped.code, signal: stopped.signal, error: stopped.error?.message}}));
    }
    const detail = 'Authenticated getAllProjects returned a result for id 71. POST body null returned HTTP ' +
      invalid.http + ' with body ' + JSON.stringify(invalid.raw.slice(0, 500));
    const reply = invalid.json;
    return outcome(reply?.jsonrpc === '2.0' && reply.id === null &&
      Number.isInteger(reply.error?.code) && typeof reply.error?.message === 'string' &&
      !Object.hasOwn(reply, 'result') ? 'pass' : 'fail', detail);
  } finally {
    if (child && exited) {
      child.kill('SIGTERM');
      const timer = setTimeout(() => child.kill('SIGKILL'), 2000);
      await exited;
      clearTimeout(timer);
    }
    await rm(dir, {recursive: true, force: true});
  }
}
try { console.log(JSON.stringify(await run())); }
catch (error) {
  console.error(error);
  console.log(JSON.stringify(outcome('infrastructure', error.message)));
}
