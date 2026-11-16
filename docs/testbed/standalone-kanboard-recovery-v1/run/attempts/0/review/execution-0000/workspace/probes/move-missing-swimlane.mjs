import {spawn} from 'node:child_process';
import {access, mkdtemp, rm} from 'node:fs/promises';
import {createServer} from 'node:net';
import {tmpdir} from 'node:os';
import {resolve, join} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';

const report = (status, evidence) => ({status, detail: JSON.stringify(evidence)});
async function review() {
  let scratch, child, done, childExit, launchError;
  let stderr = '', stage = 'entrypoint', healthy = false;
  const entry = resolve(process.argv[2], 'index.mjs');
  try {
    try { await access(entry); }
    catch (error) {
      if (error.code === 'ENOENT') return report('fail', {stage, message: 'Missing index.mjs'});
      throw error;
    }
    stage = 'reserve port';
    const socket = createServer();
    const port = await new Promise((ok, bad) => {
      socket.once('error', bad);
      socket.listen(0, '127.0.0.1', () => {
        const {port} = socket.address();
        socket.close(error => error ? bad(error) : ok(port));
      });
    });
    scratch = await mkdtemp(join(tmpdir(), 'kb-move-'));
    child = spawn(process.execPath, [entry, '--port', String(port), '--data', join(scratch, 'data')], {
      cwd: scratch, stdio: ['ignore', 'ignore', 'pipe']
    });
    child.stderr.on('data', chunk => { stderr = (stderr + chunk).slice(-4000); });
    done = new Promise(ok => {
      child.once('error', error => { launchError = error.message; ok(); });
      child.once('exit', (code, signal) => { childExit = {code, signal}; ok(); });
    });
    const url = 'http://127.0.0.1:' + port;
    stage = 'startup';
    for (let i = 0; ; i++) {
      try {
        await (await fetch(url, {signal: AbortSignal.timeout(500)})).text();
        break;
      } catch (error) {
        if (launchError || childExit || i >= 40) throw error;
        await delay(100);
      }
    }
    let id = 0;
    async function rpc(method, params) {
      const response = await fetch(url + '/jsonrpc.php', {
        method: 'POST',
        headers: {'Content-Type': 'application/json',
          Authorization: 'Basic ' + Buffer.from('jsonrpc:agrestic-test-token').toString('base64')},
        body: JSON.stringify({jsonrpc: '2.0', id: ++id, method, params}),
        signal: AbortSignal.timeout(3000)
      });
      return JSON.parse(await response.text());
    }
    stage = 'fixture';
    const project_id = (await rpc('createProject', {name: 'Move parameter review'})).result;
    const columns = (await rpc('getColumns', {project_id})).result;
    if (!Number.isInteger(project_id) || project_id <= 0 || !Array.isArray(columns) || columns.length < 3)
      return report('fail', {stage, project_id, columns});
    const task_id = (await rpc('createTask', {project_id, title: 'Move parameter fixture'})).result;
    const task = (await rpc('getTask', {task_id})).result;
    if (!Number.isInteger(task_id) || task_id <= 0 || !(+task?.swimlane_id > 0))
      return report('fail', {stage, task_id, task});
    const location = task => task ? [+task.column_id, +task.position] : null;
    stage = 'complete move control';
    const control = await rpc('moveTaskPosition', {
      project_id, task_id, column_id: +columns[1].id, position: 1, swimlane_id: +task.swimlane_id
    });
    const before = location((await rpc('getTask', {task_id})).result);
    if (control.result !== true || before?.[0] !== +columns[1].id || before?.[1] !== 1)
      return report('fail', {stage, control, before});
    healthy = true;
    stage = 'move omitting swimlane_id';
    const params = {project_id, task_id, column_id: +columns[2].id, position: 1};
    const reply = await rpc('moveTaskPosition', params);
    stage = 'read location after omitted parameter';
    const after = location((await rpc('getTask', {task_id})).result);
    return report(reply.error && !Object.hasOwn(reply, 'result') &&
      after?.[0] === before[0] && after?.[1] === before[1] ? 'pass' : 'fail',
      {params, control, before, reply, after});
  } catch (error) {
    if (done) await Promise.race([done, delay(150)]);
    const code = error.cause?.code ?? error.code;
    const disconnected = ['UND_ERR_SOCKET', 'ECONNRESET', 'EPIPE'].includes(code) ||
      (code === 'ECONNREFUSED' && childExit?.code != null);
    const resourceError = /EADDRINUSE|EACCES|EPERM|ENOSPC|ENOMEM|EMFILE|ENFILE/.test(stderr);
    const crash = healthy && disconnected && !childExit?.signal && !launchError && !resourceError;
    const malformed = healthy && error instanceof SyntaxError;
    return report(crash || malformed ? 'fail' : 'infrastructure',
      {stage, message: error.message, code, childExit, launchError, stderr});
  } finally {
    if (child && !childExit && !launchError) {
      child.kill('SIGTERM');
      const timer = setTimeout(() => child.kill('SIGKILL'), 2000);
      await done;
      clearTimeout(timer);
    }
    if (scratch) await rm(scratch, {recursive: true, force: true});
  }
}
console.log(JSON.stringify(await review()));
