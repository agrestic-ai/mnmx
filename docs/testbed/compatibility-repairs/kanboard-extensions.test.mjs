import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const entry = fileURLToPath(new URL('./candidates/kanboard/index.mjs', import.meta.url));

test('authenticated batch dispatch, exact IDs and notification mutations', { timeout: 15_000 }, async t => {
  const directory = await mkdtemp(join(tmpdir(), 'kanboard-extensions-'));

  const server = createServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address();
  await new Promise(resolve => server.close(resolve));

  const candidate = spawn(process.execPath, [entry, '--port', String(port), '--data', directory], { stdio: 'ignore' });
  const closed = once(candidate, 'close');
  t.after(async () => {
    candidate.kill();
    const [exit] = await closed;
    await rm(directory, { recursive: true, force: true });
    assert.equal(exit, 0);
  });

  const headers = {
    'Content-Type': 'application/json',
    Authorization: 'Basic ' + Buffer.from('jsonrpc:agrestic-test-token').toString('base64'),
  };
  const end = Date.now() + 5_000;
  const url = 'http://127.0.0.1:' + port + '/jsonrpc.php';
  async function post(body) {
    const response = await fetch(url, { method: 'POST', headers, body });
    assert.equal(response.status, 200);
    return response.text();
  }
  const method = (method, params, id) => ({ jsonrpc: '2.0', method, params, id });
  const rpc = async (name, params, id = 1) => JSON.parse(await post(JSON.stringify(method(name, params, id))));
  while (true) {
    try {
      assert.deepEqual((await rpc('getAllProjects')).result, []);
      break;
    } catch (error) {
      if (error.cause?.code !== 'ECONNREFUSED' || Date.now() > end) throw error;
      await new Promise(resolve => setTimeout(resolve, 40));
    }
  }

  const project = method('createProject', { name: 'Mixed batch fixture' });
  const read = method('getAllProjects', {}, null);
  const batch = await post('[' + JSON.stringify(project) + ',null,' + JSON.stringify(read) +
    ',{"jsonrpc":"2.0","method":"getAllProjects","id":-9007199254740993}]');
  const results = JSON.parse(batch);
  assert.equal(results.length, 3);
  assert.equal(results[0].error.code, -32600);
  assert.equal(results[1].id, null);
  assert.equal(results[1].result[0].name, 'Mixed batch fixture');
  assert.match(batch, /"id":-9007199254740993,/);
  assert.equal(results[2].result[0].id, results[1].result[0].id);

  const projectId = results[1].result[0].id;
  const columns = (await rpc('getColumns', { project_id: projectId })).result;
  const tasks = ['First', 'Second'].map(title => method('createTask', {
    title, project_id: projectId, column_id: 0,
  }));
  assert.equal(await post(JSON.stringify(tasks)), '');
  assert.deepEqual((await rpc('getAllTasks', { project_id: projectId })).result.map(task => task.column_id),
    [columns[0].id, columns[0].id]);
});
