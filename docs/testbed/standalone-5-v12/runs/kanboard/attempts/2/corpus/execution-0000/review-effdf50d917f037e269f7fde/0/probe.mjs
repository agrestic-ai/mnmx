import {spawn} from 'node:child_process';
import {access, mkdtemp, rm} from 'node:fs/promises';
import {once} from 'node:events';
import {createServer} from 'node:net';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';

let dir, child, ended, exit, stderr = '', spawnError, stage = 'startup', healthy = false;
let outcome;
function report(status, detail) {
  return {status, detail: JSON.stringify({stage, detail, exit: exit ?? null, stderr: status === 'pass' ? undefined : stderr})};
}
async function run() {
  const entry = resolve(process.argv[2], 'index.mjs');
  try { await access(entry); } catch (error) {
    if (error.code === 'ENOENT') return report('fail', 'Missing index.mjs');
    throw error;
  }
  dir = await mkdtemp(join(tmpdir(), 'kb-rpc-review-'));
  const socket = createServer();
  socket.listen(0, '127.0.0.1');
  await once(socket, 'listening');
  const port = socket.address().port;
  await new Promise((done, reject) => socket.close(error => error ? reject(error) : done()));
  child = spawn(process.execPath, [entry, '--port', String(port), '--data', dir], {cwd: dir, stdio: ['ignore', 'ignore', 'pipe']});
  child.stderr.on('data', chunk => { stderr = (stderr + chunk).slice(-4000); });
  ended = new Promise(done => {
    child.once('error', error => { spawnError = error; done(); });
    child.once('exit', (code, signal) => { exit = {code, signal}; done(); });
  });
  const rpc = (id) => ({jsonrpc:'2.0', method:'getAllProjects', params:{}, id});
  async function post(body) {
    const response = await fetch('http://127.0.0.1:' + port + '/jsonrpc.php', {
      method:'POST',
      headers:{'content-type':'application/json', authorization:'Basic ' + Buffer.from('jsonrpc:agrestic-test-token').toString('base64')},
      body, signal:AbortSignal.timeout(3000)
    });
    const text = await response.text();
    let json;
    try {json = JSON.parse(text);} catch (error) {if (!(error instanceof SyntaxError)) throw error;}
    return {http:response.status, text, json};
  }
  const valid = (value, id) => value?.jsonrpc === '2.0' && value.id === id && Array.isArray(value.result) && !Object.hasOwn(value, 'error');
  stage = 'authenticated getAllProjects positive control';
  let control;
  for (let i = 0; i < 60 && !exit && !spawnError; i++) {
    try { control = await post(JSON.stringify(rpc(71))); break; } catch (error) {
      if (error.cause?.code !== 'ECONNREFUSED') throw error;
      await delay(100);
    }
  }
  if (!control) {
    const tooling = spawnError || /EACCES|EPERM|EADDRINUSE|ENOENT|not found|No such file|cannot bind/i.test(stderr);
    return report(exit && !exit.signal && !tooling ? 'fail' : 'infrastructure', spawnError?.message || 'No response at startup');
  }
  if (!valid(control.json, 71)) return report('fail', control);
  healthy = true;
  stage = 'batch of two authenticated getAllProjects requests';
  const response = await post(JSON.stringify([rpc(72), rpc('second')]));
  const values = response.json;
  const ok = Array.isArray(values) && values.length === 2 &&
    values.some(value => valid(value, 72)) && values.some(value => valid(value, 'second'));
  return report(ok ? 'pass' : 'fail', response);
}
try { outcome = await run(); }
catch (error) {
  if (healthy) await Promise.race([ended, delay(250)]);
  const code = error.cause?.code ?? error.code;
  const loss = ['UND_ERR_SOCKET', 'ECONNRESET', 'EPIPE'].includes(code);
  const infrastructure = spawnError || exit?.signal || ['EACCES','EPERM','EADDRINUSE','EMFILE','ENFILE','ENOMEM'].includes(code) || /EACCES|EPERM|EMFILE|ENFILE|ENOMEM/i.test(stderr);
  outcome = report(healthy && !infrastructure && (exit || loss) ? 'fail' : 'infrastructure', {message:error.message, code});
} finally {
  if (child && !exit && !spawnError) {
    child.kill('SIGTERM');
    const timer = setTimeout(() => child.kill('SIGKILL'), 2000);
    await ended;
    clearTimeout(timer);
  }
  if (dir) {
    try {await rm(dir, {recursive:true, force:true});}
    catch (error) {outcome = report('infrastructure', error.message);}
  }
}
console.log(JSON.stringify(outcome));
