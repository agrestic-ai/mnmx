import { spawn } from 'node:child_process';
import { constants } from 'node:fs';
import { access, mkdtemp, rm } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

let stage = 'entrypoint', dir, child, exited, childError, stderr = '';
let result;
const report = (status, evidence) => {
  result = {status, detail: JSON.stringify({stage, ...evidence, exited, childError, stderr})};
};
function matchesInteger(token, expected) {
  const parts = /^(-?)(\d+)(?:\.(\d+))?(?:[eE]([+-]?\d+))?$/.exec(token ?? '');
  if (!parts) return false;
  const [, sign, integer, fraction = '', exponent = '0'] = parts;
  const digits = (integer + fraction).replace(/^0+/, '');
  const significant = digits.replace(/0+$/, '');
  return sign === '' && significant === expected &&
    BigInt(exponent) - BigInt(fraction.length) + BigInt(digits.length - significant.length) === 0n;
}
async function freePort() {
  const socket = createServer();
  return new Promise((resolvePort, reject) => {
    socket.once('error', reject);
    socket.listen(0, '127.0.0.1', () => {
      const {port} = socket.address();
      socket.close(error => error ? reject(error) : resolvePort(port));
    });
  });
}

try {
  const entry = resolve(process.argv[2], 'index.mjs');
  let missing = false;
  try { await access(entry, constants.R_OK); }
  catch (error) { if (error.code !== 'ENOENT') throw error; missing = true; }
  if (missing) {
    report('fail', {entry, reason: 'Missing index.mjs'});
  } else {
    stage = 'launch';
    dir = await mkdtemp(join(tmpdir(), 'kb-large-id-'));
    const port = await freePort();
    const url = 'http://127.0.0.1:' + port;
    child = spawn(process.execPath, [entry, '--port', String(port), '--data', dir],
      {cwd: dir, stdio: ['ignore', 'ignore', 'pipe']});
    const done = new Promise(resolveExit => {
      child.once('exit', (code, signal) => { exited = {code, signal}; resolveExit(); });
      child.once('error', error => { childError = String(error); resolveExit(); });
    });
    child.stderr.on('data', chunk => { stderr = (stderr + chunk).slice(-3000); });
    try {
      const post = async id => {
        const response = await fetch(url + '/jsonrpc.php', {
          method: 'POST',
          headers: {'content-type': 'application/json',
            authorization: 'Basic ' + Buffer.from('jsonrpc:agrestic-test-token').toString('base64')},
          body: '{"jsonrpc":"2.0","method":"getAllProjects","params":{},"id":' + id + '}',
          signal: AbortSignal.timeout(2500),
        });
        const body = await response.text();
        let envelope, idToken;
        try {
          envelope = JSON.parse(body, (key, value, context) => {
            if (key === 'id') idToken = context?.source;
            return value;
          });
        } catch (error) { if (!(error instanceof SyntaxError)) throw error; }
        return {http: response.status, body, envelope, idToken};
      };
      stage = 'positive control with integer id 29';
      let control;
      for (let attempt = 0; attempt < 50; attempt++) {
        if (exited || childError) break;
        try { control = await post('29'); break; }
        catch (error) {
          if (error.cause?.code !== 'ECONNREFUSED') throw error;
          await delay(100);
        }
      }
      const success = r => r?.envelope?.jsonrpc === '2.0' && Array.isArray(r.envelope.result) && !r.envelope.error;
      if (!success(control) || control.envelope.id !== 29) {
        report(control ? 'fail' : 'infrastructure', {control, reason: 'Positive control failed'});
      } else if (!matchesInteger(control.idToken, '29')) {
        report('infrastructure', {control, reason: 'Node must expose JSON primitive source tokens'});
      } else {
        stage = 'same call with integer id 9007199254740993';
        try {
          const tested = await post('9007199254740993');
          // Inspect the original numeric token so Number rounding cannot hide a changed id.
          const {idToken} = tested;
          report(success(tested) && matchesInteger(idToken, '9007199254740993') ? 'pass' : 'fail',
            {control: control.body, tested: tested.body, http: tested.http, idToken});
        } catch (error) {
          await delay(150);
          const code = error.cause?.code;
          const lost = ['UND_ERR_SOCKET', 'ECONNRESET', 'EPIPE'].includes(code) ||
            (code === 'ECONNREFUSED' && exited?.code != null);
          const crash = exited?.code != null && (error.name === 'TimeoutError' || lost);
          const resourceError = /EADDRINUSE|EADDRNOTAVAIL|EACCES|EPERM|EMFILE|ENFILE|ENOMEM|ENOBUFS/.test(stderr) ||
            /^(EADDRINUSE|EADDRNOTAVAIL|EACCES|EPERM|EMFILE|ENFILE|ENOMEM|ENOBUFS)$/.test(code);
          report(!exited?.signal && !childError && !resourceError && (crash || lost) ? 'fail' : 'infrastructure',
            {error: String(error), cause: String(error.cause), control: control.body});
        }
      }
    } finally {
      if (!exited && !childError) child.kill('SIGTERM');
      const timer = setTimeout(() => child.kill('SIGKILL'), 3000);
      try { await done; } finally { clearTimeout(timer); }
    }
  }
} catch (error) {
  report('infrastructure', {error: String(error), cause: String(error.cause)});
} finally {
  if (dir) {
    try { await rm(dir, {recursive: true, force: true}); }
    catch (error) { report('infrastructure', {error: String(error), previous: result}); }
  }
}
console.log(JSON.stringify(result));
