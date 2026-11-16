import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { access, mkdtemp, rm } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

let directory, child, closed, exit, spawnError, stderr = '';
let stage = 'locate entrypoint', healthy = false, outcome;
const set = (status, detail) => ({status, detail});
try {
  const entrypoint = resolve(process.argv[2], 'index.mjs');
  await access(entrypoint);
  stage = 'reserve loopback port';
  const socket = createServer();
  socket.listen(0, '127.0.0.1');
  await once(socket, 'listening');
  const {port} = socket.address();
  await new Promise((done, reject) => socket.close(error => error ? reject(error) : done()));
  directory = await mkdtemp(join(tmpdir(), 'kanboard-user-'));
  stage = 'start service';
  child = spawn(process.execPath, [entrypoint, '--port', String(port), '--data', directory],
    {cwd: directory, stdio: ['ignore', 'ignore', 'pipe']});
  child.on('error', error => { spawnError = error; });
  child.stderr.on('data', chunk => { stderr = (stderr + chunk).slice(-4000); });
  closed = new Promise(done => child.once('close', (code, signal) => {
    exit = {code, signal};
    done();
  }));
  const base = 'http://127.0.0.1:' + port;
  let ready = false;
  for (let i = 0; i < 60 && !exit && !spawnError; i++) {
    try {
      const response = await fetch(base, {signal: AbortSignal.timeout(400)});
      await response.text();
      if (response.ok) { ready = true; break; }
    } catch (error) {
      if (!['ECONNREFUSED', 'ECONNRESET'].includes(error.cause?.code) && error.name !== 'TimeoutError') throw error;
    }
    await delay(100);
  }
  if (!ready) throw spawnError ?? new Error('Service did not become ready');
  async function createUser(id, params) {
    const response = await fetch(base + '/jsonrpc.php', {
      method: 'POST', signal: AbortSignal.timeout(4000),
      headers: {'content-type': 'application/json',
        authorization: 'Basic ' + Buffer.from('jsonrpc:agrestic-test-token').toString('base64')},
      body: JSON.stringify({jsonrpc: '2.0', id, method: 'createUser', params})
    });
    const body = await response.text();
    let envelope;
    try { envelope = JSON.parse(body); }
    catch (error) { if (!(error instanceof SyntaxError)) throw error; }
    return {http: response.status, body, envelope};
  }
  stage = 'createUser with username and password';
  const control = await createUser(1, {username: 'review-control', password: 'control-password'});
  if (control.envelope?.id !== 1 || !Number.isInteger(control.envelope.result) || control.envelope.result <= 0) {
    outcome = set('fail', JSON.stringify({stage, control}));
  } else {
    healthy = true;
    stage = 'createUser with password and omitted username';
    const tested = await createUser(2, {password: 'missing-username-password'});
    const rejected = tested.envelope?.jsonrpc === '2.0' && tested.envelope.error &&
      !Object.hasOwn(tested.envelope, 'result');
    outcome = set(rejected ? 'pass' : 'fail', JSON.stringify({stage, control, tested}));
  }
} catch (error) {
  if (healthy && closed) await Promise.race([closed, delay(250)]);
  const lost = ['ECONNRESET', 'EPIPE', 'UND_ERR_SOCKET'].includes(error.cause?.code);
  const productFailure = (stage === 'locate entrypoint' && error.code === 'ENOENT') ||
    (healthy && !spawnError && !exit?.signal && (lost || (exit && exit.code !== null)));
  outcome = set(productFailure ? 'fail' : 'infrastructure',
    JSON.stringify({stage, error: String(error), cause: error.cause?.code, exit, stderr}));
} finally {
  if (child && !exit) {
    child.kill('SIGTERM');
    await Promise.race([closed, delay(2000, undefined, {ref: false})]);
    if (!exit) {
      child.kill('SIGKILL');
      await closed;
    }
  }
  if (directory) await rm(directory, {recursive: true, force: true});
}
console.log(JSON.stringify(outcome));
