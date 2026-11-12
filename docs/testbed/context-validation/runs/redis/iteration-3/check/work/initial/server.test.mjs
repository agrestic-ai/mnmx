import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { createConnection, createServer } from 'node:net';
import { dirname, join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

const entry = fileURLToPath(new URL('./index.mjs', import.meta.url));
const bytes = Buffer.from([0, 13, 10, 128, 255]);
const wrongType = 'WRONGTYPE Operation against a key holding the wrong kind of value';
const badInteger = 'ERR value is not an integer or out of range';
const nilArray = Symbol('RESP null array');

function request(args) {
  const parts = [Buffer.from(`*${args.length}\r\n`)];
  for (const arg of args) {
    const value = Buffer.isBuffer(arg) ? arg : Buffer.from(String(arg));
    parts.push(Buffer.from(`$${value.length}\r\n`), value, Buffer.from('\r\n'));
  }
  return Buffer.concat(parts);
}

function parse(buffer, offset = 0) {
  const line = buffer.indexOf('\r\n', offset);
  if (line === -1) return null;
  const type = String.fromCharCode(buffer[offset]);
  const header = buffer.toString('utf8', offset + 1, line);
  let end = line + 2;
  let value;
  switch (type) {
    case '+': value = header; break;
    case '-': value = { error: header }; break;
    case ':': value = BigInt(header); break;
    case '$': {
      const length = Number(header);
      if (length === -1) {
        value = null;
      } else {
        if (buffer.length < end + length + 2) return null;
        value = buffer.subarray(end, end + length);
        end += length + 2;
      }
      break;
    }
    case '*': {
      const length = Number(header);
      value = length === -1 ? nilArray : [];
      for (let i = 0; i < length; i++) {
        const element = parse(buffer, end);
        if (!element) return null;
        value.push(element.value);
        end = element.end;
      }
      break;
    }
    default: throw new Error(`Unexpected RESP type ${type}`);
  }
  return { value, end };
}

class Client {
  #buffer = Buffer.alloc(0);
  #pending = [];
  #closed = false;

  constructor(socket) {
    this.socket = socket;
    socket.on('data', data => {
      this.#buffer = Buffer.concat([this.#buffer, data]);
      for (;;) {
        const parsed = parse(this.#buffer);
        if (!parsed) break;
        this.#buffer = this.#buffer.subarray(parsed.end);
        const reply = this.#pending.shift();
        assert.ok(reply, 'each reply should correspond to a request');
        reply.resolve(parsed.value);
      }
    });
    socket.on('error', error => this.#rejectPending(error));
    socket.on('close', () => this.#rejectPending(new Error('Client connection closed')));
  }

  #rejectPending(error) {
    this.#closed = true;
    for (const item of this.#pending.splice(0)) item.reject(error);
  }

  async #send(buffer, count, fragment = false) {
    assert.equal(this.#closed, false);
    const replies = Promise.all(Array.from({ length: count }, () =>
      new Promise((resolve, reject) => this.#pending.push({ resolve, reject }))));
    if (fragment) {
      for (const byte of buffer) {
        this.socket.write(Buffer.from([byte]));
        await sleep(1);
      }
    } else {
      this.socket.write(buffer);
    }
    return replies;
  }

  pipeline(...commands) {
    return this.#send(Buffer.concat(commands.map(request)), commands.length);
  }

  async command(...args) {
    return (await this.pipeline(args))[0];
  }

  async fragmented(...args) {
    return (await this.#send(request(args), 1, true))[0];
  }
}

async function findPort() {
  const server = createServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address();
  server.close();
  await once(server, 'close');
  return port;
}

async function fixture(t) {
  const dir = await mkdtemp(join(dirname(entry), '.resp2-tests-'));
  let port;
  let child;
  let exit;
  let diagnostics;
  const clients = new Set();

  async function connect() {
    const socket = createConnection(port, '127.0.0.1');
    await once(socket, 'connect');
    socket.setNoDelay(true);
    clients.add(socket);
    socket.once('close', () => clients.delete(socket));
    return new Client(socket);
  }

  async function start() {
    diagnostics = '';
    child = spawn(process.execPath, [entry, '--port', String(port), '--dir', dir], {
      stdio: ['ignore', 'ignore', 'pipe'],
    });
    child.stderr.on('data', data => { diagnostics += data; });
    exit = once(child, 'exit');
    for (let attempts = 0; attempts < 100; attempts++) {
      if (child.exitCode !== null || child.signalCode !== null) break;
      try {
        return await connect();
      } catch (error) {
        if (error.code !== 'ECONNREFUSED') throw error;
        await sleep(10);
      }
    }
    assert.fail(`Server did not start: ${diagnostics}`);
  }

  async function stop() {
    if (!child) return;
    child.kill('SIGTERM');
    const [code, signal] = await exit;
    child = null;
    for (const socket of clients) socket.destroy();
    assert.equal(signal, null, diagnostics);
    assert.equal(code, 0, diagnostics);
  }

  t.after(async () => {
    try {
      await stop();
    } finally {
      await rm(dir, { force: true, recursive: true });
    }
  });

  port = await findPort();
  return { start, stop, connect, client: await start() };
}

const b = value => Buffer.from(value);
const error = message => ({ error: message });

test('RESP2 preserves request fragments, pipeline order, and arbitrary bulk bytes', async t => {
  const { client } = await fixture(t);
  assert.deepEqual(await client.fragmented('eChO', bytes), bytes);
  const long = Buffer.alloc(128 * 1024, 0xaf);
  assert.deepEqual(await client.pipeline(
    ['PiNg'], ['pInG', bytes], ['ECHO', ''], ['GET', 'missing'], ['GET'],
    ['ECHO', long], ['ECHO', 'after backpressure'],
  ), [
    'PONG', bytes, b(''), null, error("ERR wrong number of arguments for 'get' command"),
    long, b('after backpressure'),
  ]);
});

test('conditional writes, mixed-type MGET, repeated keys and signed 64-bit INCR', async t => {
  const { client } = await fixture(t);
  const otherBytes = Buffer.from([0, 13, 10, 128, 254]);
  assert.deepEqual(await client.pipeline(
    ['SET', bytes, otherBytes, 'xX'], ['SET', bytes, bytes, 'NX'],
    ['SET', bytes, 'ignored', 'NX'], ['GET', bytes],
    ['SET', bytes, otherBytes, 'XX'], ['GET', bytes], ['HSET', 'hash', 'field', 'value'],
    ['MSET', 'a', '1', 'a', '2', 'b', '3'], ['MGET', 'a', 'b', 'hash', 'missing', bytes],
    ['EXISTS', bytes, 'missing', bytes, 'hash'], ['DEL', bytes, bytes, 'missing'],
    ['TYPE', bytes], ['TYPE', 'a'], ['TYPE', 'hash'], ['GET', 'hash'],
  ), [
    null, 'OK', null, bytes, 'OK', otherBytes, 1n, 'OK',
    [b('2'), b('3'), null, null, otherBytes], 3n, 1n,
    'none', 'string', 'hash', error(wrongType),
  ]);

  assert.deepEqual(await client.pipeline(
    ['INCR', 'fresh'], ['SET', 'number', '-9223372036854775808'], ['INCR', 'number'],
    ['SET', 'number', '9007199254740992'], ['INCR', 'number'], ['GET', 'number'],
    ['SET', 'number', '9223372036854775807'], ['INCR', 'number'], ['GET', 'number'],
  ), [
    1n, 'OK', -9223372036854775807n, 'OK', 9007199254740993n, b('9007199254740993'),
    'OK', error('ERR increment or decrement would overflow'), b('9223372036854775807'),
  ]);
  for (const invalid of ['9223372036854775808', '-9223372036854775809', '01', '+1', '-0', '1\n', '', bytes]) {
    assert.deepEqual(await client.pipeline(['SET', 'number', invalid], ['INCR', 'number'], ['GET', 'number']),
      ['OK', error(badInteger), Buffer.from(invalid)]);
  }
});

test('aggregate operations preserve binary identities, order, counts, and empty-key behavior', async t => {
  const { client } = await fixture(t);
  const invalidUtf8 = Buffer.from([254]);
  const otherInvalidUtf8 = Buffer.from([255]);
  assert.deepEqual(await client.pipeline(
    ['HGET', 'hash', bytes], ['HGETALL', 'hash'], ['HDEL', 'hash', bytes],
    ['HSET', 'hash', bytes, bytes, invalidUtf8, 'before', invalidUtf8, 'after'],
    ['HSET', 'hash', bytes, 'updated'], ['HGET', 'hash', invalidUtf8],
    ['HGET', 'hash', otherInvalidUtf8],
  ), [null, [], 0n, 2n, 0n, b('after'), null]);
  const fields = await client.command('HGETALL', 'hash');
  const fieldValues = new Map();
  for (let i = 0; i < fields.length; i += 2) fieldValues.set(fields[i].toString('hex'), fields[i + 1]);
  assert.deepEqual(fieldValues, new Map([
    [bytes.toString('hex'), b('updated')], [invalidUtf8.toString('hex'), b('after')],
  ]));
  assert.deepEqual(await client.pipeline(
    ['HDEL', 'hash', bytes, bytes, invalidUtf8], ['TYPE', 'hash'],
    ['LRANGE', 'list', 0, -1], ['LPOP', 'list'], ['RPOP', 'list'],
    ['RPUSH', 'list', 'c', 'd'], ['LPUSH', 'list', 'b', 'a'], ['RPUSH', 'list', bytes],
    ['TYPE', 'list'], ['LRANGE', 'list', -99, 99], ['LRANGE', 'list', -3, -2],
    ['LRANGE', 'list', 2, -99], ['LRANGE', 'list', '9223372036854775807', -1],
    ['LPOP', 'list'], ['RPOP', 'list'], ['RPOP', 'list'], ['LPOP', 'list'], ['RPOP', 'list'],
    ['TYPE', 'list'],
  ), [
    2n, 'none', [], null, null, 2n, 4n, 5n, 'list', [b('a'), b('b'), b('c'), b('d'), bytes],
    [b('c'), b('d')], [], [], b('a'), bytes, b('d'), b('b'), b('c'), 'none',
  ]);
  assert.deepEqual(await client.pipeline(
    ['SCARD', 'set'], ['SMEMBERS', 'set'], ['SREM', 'set', bytes],
    ['SADD', 'set', invalidUtf8, otherInvalidUtf8, invalidUtf8], ['SADD', 'set', otherInvalidUtf8],
    ['SCARD', 'set'], ['TYPE', 'set'], ['LRANGE', 'set', 0, -1],
  ), [0n, [], 0n, 2n, 0n, 2n, 'set', error(wrongType)]);
  assert.deepEqual(new Set((await client.command('SMEMBERS', 'set')).map(value => value.toString('hex'))),
    new Set(['fe', 'ff']));
  assert.deepEqual(await client.pipeline(['SREM', 'set', invalidUtf8, invalidUtf8, otherInvalidUtf8], ['TYPE', 'set']),
    [2n, 'none']);
});

test('expiry retains full integer precision and follows overwrite, persist, and delete semantics', async t => {
  const { client } = await fixture(t);
  const huge = 8000000000000000513n;
  const replies = await client.pipeline(
    ['PTTL', 'key'], ['PEXPIRE', 'key', 500], ['PERSIST', 'key'],
    ['SET', 'key', 'first', 'PX', huge], ['PTTL', 'key'],
    ['SET', 'key', 'second'], ['PTTL', 'key'],
    ['PEXPIRE', 'key', huge], ['PTTL', 'key'], ['PERSIST', 'key'], ['PTTL', 'key'],
    ['PERSIST', 'key'], ['PEXPIRE', 'key', 0], ['PTTL', 'key'], ['GET', 'key'],
  );
  assert.deepEqual(replies.slice(0, 4), [-2n, 0n, 0n, 'OK']);
  for (const index of [4, 8]) assert.ok(replies[index] > 0n && replies[index] <= huge);
  assert.deepEqual(replies.slice(5, 8), ['OK', -1n, 1n]);
  assert.deepEqual(replies.slice(9), [1n, -1n, 0n, 1n, -2n, null]);

  assert.deepEqual(await client.pipeline(
    ['SET', 'key', '5', 'PX', 1200], ['INCR', 'key'], ['PTTL', 'key'],
    ['PEXPIRE', 'key', '-9223372036854775808'], ['GET', 'key'],
  ).then(([set, incr, ttl, expire, get]) => [set, incr, ttl > 0n && ttl <= 1200n, expire, get]),
  ['OK', 6n, true, 1n, null]);
  await client.command('SET', 'key', 'transient', 'PX', 25);
  await sleep(50);
  assert.deepEqual(await client.pipeline(['GET', 'key'], ['EXISTS', 'key'], ['TYPE', 'key'], ['PTTL', 'key']),
    [null, 0n, 'none', -2n]);
});

test('transactions queue, discard, return nested results and errors, and use one expiry time', async t => {
  const { client, connect } = await fixture(t);
  const observer = await connect();
  assert.deepEqual(await client.pipeline(
    ['MULTI'], ['SET', 'key', 'value'], ['MULTI'], ['GET', 'key'],
  ), ['OK', 'QUEUED', error('ERR MULTI calls can not be nested'), 'QUEUED']);
  assert.equal(await observer.command('GET', 'key'), null);
  assert.deepEqual(await client.command('EXEC'), ['OK', b('value')]);
  assert.deepEqual(await client.pipeline(['MULTI'], ['DEL', 'key'], ['DISCARD'], ['GET', 'key']),
    ['OK', 'QUEUED', 'OK', b('value')]);
  assert.deepEqual(await client.pipeline(
    ['MULTI'], ['RPUSH', 'key', 'wrong type'], ['MSET', 'other', bytes, 'third', '3'],
    ['MGET', 'other', 'third', 'missing'], ['EXEC'],
  ), ['OK', 'QUEUED', 'QUEUED', 'QUEUED', [error(wrongType), 'OK', [bytes, b('3'), null]]]);

  const many = Array.from({ length: 25_000 }, (_, index) => String(index));
  assert.deepEqual(await client.pipeline(
    ['MULTI'], ['SET', 'transient', 'live', 'PX', 1], ['SADD', 'big-set', ...many],
    ['PTTL', 'transient'], ['GET', 'transient'], ['EXEC'],
  ), ['OK', 'QUEUED', 'QUEUED', 'QUEUED', 'QUEUED', ['OK', 25_000n, 1n, b('live')]]);
});

test('WATCH detects external writes and expiry, and UNWATCH clears watched state', async t => {
  const { client, connect } = await fixture(t);
  const other = await connect();
  assert.equal(await client.command('WATCH', 'watched', bytes), 'OK');
  assert.deepEqual(await client.pipeline(['MULTI'], ['SET', 'uncommitted', 'value']), ['OK', 'QUEUED']);
  assert.equal(await other.command('SET', bytes, 'changed'), 'OK');
  assert.equal(await client.command('EXEC'), nilArray);
  assert.equal(await other.command('GET', 'uncommitted'), null);

  assert.equal(await client.command('WATCH', 'watched'), 'OK');
  assert.equal(await other.command('SET', 'watched', 'changed'), 'OK');
  assert.deepEqual(await client.pipeline(['UNWATCH'], ['MULTI'], ['GET', 'watched'], ['EXEC']),
    ['OK', 'OK', 'QUEUED', [b('changed')]]);

  await other.command('SET', 'watched', 'temporary', 'PX', 120);
  await client.command('WATCH', 'watched');
  await client.command('MULTI');
  await client.command('GET', 'watched');
  await sleep(150);
  assert.equal(await client.command('EXEC'), nilArray);

  await other.command('SADD', 'members', 'one');
  await client.command('WATCH', 'members');
  assert.equal(await other.command('SADD', 'members', 'one'), 0n);
  assert.deepEqual(await client.pipeline(['MULTI'], ['SCARD', 'members'], ['EXEC']),
    ['OK', 'QUEUED', [1n]]);
});

test('SAVE and restart preserve binary data, every type, and absolute expiry', async t => {
  const { client, start, stop } = await fixture(t);
  const huge = 8000000000000000513n;
  assert.deepEqual(await client.pipeline(
    ['SET', bytes, bytes, 'PX', huge], ['HSET', 'hash', bytes, bytes],
    ['RPUSH', 'list', bytes, 'next'], ['SADD', 'set', bytes],
    ['SET', 'persistent', 'yes'], ['SET', 'temporary', 'old', 'PX', 150], ['SAVE'],
  ), ['OK', 1n, 2n, 1n, 'OK', 'OK', 'OK']);
  await stop();
  await sleep(170);
  const restarted = await start();
  assert.deepEqual(await restarted.pipeline(
    ['GET', bytes], ['HGET', 'hash', bytes], ['LRANGE', 'list', 0, -1], ['SMEMBERS', 'set'],
    ['GET', 'persistent'], ['PTTL', 'persistent'], ['PTTL', 'temporary'],
  ), [bytes, bytes, [bytes, b('next')], [bytes], b('yes'), -1n, -2n]);
  const ttl = await restarted.command('PTTL', bytes);
  assert.ok(ttl > 0n && ttl < huge);
  assert.equal(await restarted.command('DEL', 'persistent'), 1n);
  assert.equal(await restarted.command('SAVE'), 'OK');
  await stop();
  const secondRestart = await start();
  assert.equal(await secondRestart.command('GET', 'persistent'), null);
  assert.deepEqual(await secondRestart.command('GET', bytes), bytes);
});
