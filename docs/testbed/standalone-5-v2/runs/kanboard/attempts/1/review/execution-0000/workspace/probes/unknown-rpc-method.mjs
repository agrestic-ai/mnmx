import {spawn} from 'node:child_process';
import {mkdtemp, rm, access} from 'node:fs/promises';
import {createServer} from 'node:net';
import {resolve, join} from 'node:path';
import {tmpdir} from 'node:os';

async function run() {
  const entry = resolve(process.argv[2], 'index.mjs');
  try { await access(entry); }
  catch (error) {
    if (error.code === 'ENOENT') return {status:'fail', detail:'Missing index.mjs'};
    throw error;
  }
  const listener = createServer();
  await new Promise((done, reject) => {
    listener.once('error', reject);
    listener.listen(0, '127.0.0.1', done);
  });
  const port = listener.address().port;
  await new Promise(done => listener.close(done));
  const dir = await mkdtemp(join(tmpdir(), 'kanboard-rpc-'));
  let child, exited, stopped = false, spawnError;
  try {
    child = spawn(process.execPath, [entry, '--port', String(port), '--data', dir], {
      cwd:dir, stdio:['ignore','ignore','inherit']
    });
    exited = new Promise(done => {
      child.once('error', error => { spawnError = error; done(); });
      child.once('exit', () => { stopped = true; done(); });
    });
    async function rpc(method, id) {
      const response = await fetch('http://127.0.0.1:'+port+'/jsonrpc.php', {
        method:'POST',
        headers:{authorization:'Basic '+Buffer.from('jsonrpc:agrestic-test-token').toString('base64'),
          'content-type':'application/json'},
        body:JSON.stringify({jsonrpc:'2.0', id, method, params:{}}),
        signal:AbortSignal.timeout(1500)
      });
      return response.json();
    }
    let control;
    const deadline = Date.now()+7000;
    for (;;) {
      try { control = await rpc('getAllProjects', 101); break; }
      catch (error) {
        if (spawnError) throw spawnError;
        if (error instanceof SyntaxError) return {status:'fail', detail:'getAllProjects returned invalid JSON'};
        if (stopped || Date.now() > deadline) throw error;
        await new Promise(done => setTimeout(done, 100));
      }
    }
    if (control.id !== 101 || !Array.isArray(control.result) || control.error) {
      return {status:'fail', detail:'getAllProjects control: '+JSON.stringify(control)};
    }
    let observed;
    try { observed = await rpc('toString', 102); }
    catch (error) {
      if (error instanceof SyntaxError) return {status:'fail',detail:'toString returned invalid JSON'};
      throw error;
    }
    const detail = 'getAllProjects: '+JSON.stringify(control)+'; toString: '+JSON.stringify(observed);
    return {status:observed?.error?.code === -32601 && !Object.hasOwn(observed,'result') ? 'pass' : 'fail', detail};
  } finally {
    if (child && !stopped && !spawnError) {
      child.kill('SIGTERM');
      const timer = setTimeout(() => child.kill('SIGKILL'), 2000);
      await exited;
      clearTimeout(timer);
    }
    await rm(dir, {recursive:true, force:true});
  }
}

try { console.log(JSON.stringify(await run())); }
catch (error) { console.log(JSON.stringify({status:'infrastructure',detail:String(error)})); }
