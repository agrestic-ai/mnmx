import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { createConnection, createServer } from "node:net";
import { join } from "node:path";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";

const entrypoint = fileURLToPath(new URL("../index.mjs", import.meta.url));
const candidate = fileURLToPath(new URL("../", import.meta.url));
const crlf = Buffer.from("\r\n");
const missing = { bulk: null };
const aborted = { array: null };
const b = text => Buffer.from(text);
const ok = { simple: "OK" };
const queued = { simple: "QUEUED" };
const wrongType = { error: "WRONGTYPE Operation against a key holding the wrong kind of value" };
const err = message => ({ error: message });
const type = name => ({ simple: name });

function request(...args) {
  const parts = [b(`*${args.length}\r\n`)];
  for (const arg of args) {
    const bytes = Buffer.isBuffer(arg) ? arg : b(String(arg));
    parts.push(b(`$${bytes.length}\r\n`), bytes, crlf);
  }
  return Buffer.concat(parts);
}

function decode(data, start = 0) {
  const cr = data.indexOf(crlf, start);
  if (cr === -1) return undefined;
  const header = data.toString("ascii", start + 1, cr);
  let end = cr + 2;
  let value;
  switch (data[start]) {
    case 43:
      value = { simple: header };
      break;
    case 45:
      value = { error: header };
      break;
    case 58:
      value = BigInt(header);
      break;
    case 36: {
      const length = Number(header);
      if (length === -1) {
        value = missing;
        break;
      }
      if (data.length < end + length + 2) return undefined;
      value = data.subarray(end, end + length);
      assert.deepEqual(data.subarray(end + length, end + length + 2), crlf);
      end += length + 2;
      break;
    }
    case 42: {
      const length = Number(header);
      if (length === -1) {
        value = aborted;
        break;
      }
      value = [];
      for (let i = 0; i < length; i++) {
        const element = decode(data, end);
        if (!element) return undefined;
        value.push(element.value);
        end = element.end;
      }
      break;
    }
    default:
      assert.fail(`Invalid response prefix: ${data[start]}`);
  }
  return { value, end };
}

class Client {
  #buffer = Buffer.alloc(0);
  #replies = [];
  #pending = [];
  #closed = false;

  constructor(socket) {
    this.socket = socket;
    socket.on("error", () => socket.destroy());
    socket.on("close", () => {
      this.#closed = true;
      for (const { reject } of this.#pending) reject(new Error("Socket closed"));
      this.#pending = [];
    });
    socket.on("data", chunk => {
      this.#buffer = Buffer.concat([this.#buffer, chunk]);
      let offset = 0;
      for (let reply = decode(this.#buffer, offset); reply; reply = decode(this.#buffer, offset)) {
        const pending = this.#pending.shift();
        if (pending) pending.resolve(reply.value);
        else this.#replies.push(reply.value);
        offset = reply.end;
      }
      this.#buffer = this.#buffer.subarray(offset);
    });
  }

  next() {
    if (this.#replies.length) return Promise.resolve(this.#replies.shift());
    if (this.#closed) return Promise.reject(new Error("Socket closed"));
    return new Promise((resolve, reject) => this.#pending.push({ resolve, reject }));
  }

  send(...args) {
    this.socket.write(request(...args));
    return this.next();
  }

  async pipeline(commands) {
    this.socket.write(Buffer.concat(commands.map(args => request(...args))));
    return Promise.all(commands.map(() => this.next()));
  }
}

async function availablePort() {
  const server = createServer();
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const { port } = server.address();
  await new Promise((resolve, reject) => server.close(cause => cause ? reject(cause) : resolve()));
  return port;
}

async function connect(port) {
  const socket = createConnection({ host: "127.0.0.1", port });
  await once(socket, "connect");
  socket.setNoDelay(true);
  return new Client(socket);
}

async function fixture(t) {
  const dir = await mkdtemp(join(candidate, ".resp2-test-"));
  let child;
  let exited;
  let stderr;
  const clients = new Set();

  t.after(async () => {
    for (const client of clients) client.socket.destroy();
    if (child && child.exitCode === null && child.signalCode === null) {
      child.kill("SIGKILL");
      await exited;
    }
    await rm(dir, { recursive: true, force: true });
  });
  const port = await availablePort();

  async function open() {
    const client = await connect(port);
    clients.add(client);
    return client;
  }

  return {
    open,
    async start() {
      stderr = "";
      child = spawn(process.execPath, [entrypoint, "--port", String(port), "--dir", dir],
        { stdio: ["ignore", "ignore", "pipe"] });
      child.stderr.setEncoding("utf8").on("data", chunk => { stderr += chunk; });
      exited = once(child, "exit");
      for (let i = 0; i < 200; i++) {
        if (child.exitCode !== null || child.signalCode !== null) {
          throw new Error(`Server stopped before readiness: ${stderr}`);
        }
        try {
          return await open();
        } catch (cause) {
          if (cause.code !== "ECONNREFUSED") throw cause;
        }
        await delay(10);
      }
      throw new Error(`Server did not become ready: ${stderr}`);
    },
    async stop(signal = "SIGTERM") {
      assert.equal(child.kill(signal), true);
      assert.deepEqual(await exited, signal === "SIGTERM" ? [0, null] : [null, signal], stderr);
    },
  };
}

test("RESP2 framing preserves binary arguments, pipelining and reply types", { timeout: 5000 }, async t => {
  const server = await fixture(t);
  const c = await server.start();
  const data = Buffer.from([0, 13, 10, 255, 128, 36, 42, 0]);
  const stream = Buffer.concat([
    request("PiNg"), request("pInG", data), request("echo", ""), request("GET", "missing"),
    request("GET"), request("SET", data, data), request("GET", data),
  ]);
  for (let offset = 0; offset < stream.length; offset++) {
    c.socket.write(stream.subarray(offset, offset + 1));
    if (offset % 7 === 0) await delay(2);
  }
  assert.deepEqual(await Promise.all(Array.from({ length: 7 }, () => c.next())), [
    { simple: "PONG" }, data, b(""), missing,
    err("ERR wrong number of arguments for 'get' command"), ok, data,
  ]);
  assert.deepEqual(await c.send("ECHO", Buffer.alloc(100000, 0xab)), Buffer.alloc(100000, 0xab));
  await server.stop();
});

test("strings, conditions, 64-bit increments, and key counting", { timeout: 5000 }, async t => {
  const server = await fixture(t);
  const c = await server.start();
  assert.deepEqual(await c.pipeline([
    ["SET", "k", "first", "xx"], ["SET", "k", "first", "NX", "PX", 5000],
    ["SET", "k", "second", "NX"], ["GET", "k"], ["SET", "k", "second", "XX"],
    ["PTTL", "k"], ["MSET", "k", "1", "b", "2", "b", "3"],
    ["SADD", "s", "member"], ["MGET", "k", "s", "missing", "b"],
    ["GET", "s"], ["EXISTS", "k", "k", "s", "missing"], ["TYPE", "k"], ["TYPE", "s"],
    ["DEL", "k", "k", "missing", "s"], ["TYPE", "k"],
  ]), [
    missing, ok, missing, b("first"), ok, -1n, ok, 1n, [b("1"), missing, missing, b("3")],
    wrongType, 3n, type("string"), type("set"), 2n, type("none"),
  ]);

  const invalid = ["01", "+1", "-0", "1\n", "0x10", " 1", "9223372036854775808",
    "-9223372036854775809", Buffer.from([0xff])];
  for (const value of invalid) {
    assert.deepEqual(await c.pipeline([["SET", "n", value], ["INCR", "n"], ["GET", "n"]]),
      [ok, err("ERR value is not an integer or out of range"), b(value)]);
  }
  assert.deepEqual(await c.pipeline([
    ["INCR", "new"], ["SET", "min", "-9223372036854775808"], ["INCR", "min"],
    ["SET", "max", "9223372036854775806"], ["INCR", "max"], ["INCR", "max"], ["GET", "max"],
    ["SET", "timed", "4", "PX", 5000], ["INCR", "timed"],
  ]), [
    1n, ok, -9223372036854775807n, ok, 9223372036854775807n,
    err("ERR increment or decrement would overflow"), b("9223372036854775807"), ok, 5n,
  ]);
  assert.ok(await c.send("PTTL", "timed") > 0n);
  await server.stop();
});

test("hash, list and set mutations preserve bytes and remove empty keys", { timeout: 5000 }, async t => {
  const server = await fixture(t);
  const c = await server.start();
  const first = Buffer.from([0xff, 0, 13, 10]);
  const second = Buffer.from([0xfe, 0, 13, 10]);
  const empty = Buffer.alloc(0);
  assert.deepEqual(await c.pipeline([
    ["HGETALL", "h"], ["HGET", "h", first], ["HDEL", "h", first],
    ["HSET", "h", first, second, second, empty, first, empty], ["HGET", "h", first],
    ["HSET", "h", first, second], ["TYPE", "h"],
  ]), [[], missing, 0n, 2n, empty, 0n, type("hash")]);
  const hash = await c.send("HGETALL", "h");
  const fields = new Map();
  for (let i = 0; i < hash.length; i += 2) fields.set(hash[i].toString("hex"), hash[i + 1]);
  assert.deepEqual(fields, new Map([[first.toString("hex"), second], [second.toString("hex"), empty]]));
  assert.deepEqual(await c.pipeline([
    ["HDEL", "h", first, first], ["HGET", "h", second], ["HDEL", "h", second], ["TYPE", "h"],
    ["LPUSH", "l", "a", "b"], ["RPUSH", "l", first, second], ["TYPE", "l"],
    ["LRANGE", "l", -40, 99], ["LRANGE", "l", -3, -2], ["LRANGE", "l", 2, 1],
    ["LRANGE", "l", 0, -5], ["LRANGE", "l", "9223372036854775807", -1],
    ["LPOP", "l"], ["RPOP", "l"], ["LPOP", "l"], ["RPOP", "l"], ["LPOP", "l"], ["TYPE", "l"],
  ]), [
    1n, empty, 1n, type("none"), 2n, 4n, type("list"),
    [b("b"), b("a"), first, second], [b("a"), first], [], [], [],
    b("b"), second, b("a"), first, missing, type("none"),
  ]);
  assert.deepEqual(await c.pipeline([
    ["SCARD", "s"], ["SMEMBERS", "s"], ["SREM", "s", first],
    ["SADD", "s", first, first, second, empty], ["SADD", "s", empty], ["SCARD", "s"], ["TYPE", "s"],
    ["HGETALL", "s"], ["LRANGE", "s", 0, -1], ["INCR", "s"],
  ]), [0n, [], 0n, 3n, 0n, 3n, type("set"), wrongType, wrongType, wrongType]);
  assert.deepEqual(new Set((await c.send("SMEMBERS", "s")).map(value => value.toString("hex"))),
    new Set([first.toString("hex"), second.toString("hex"), ""]));
  assert.deepEqual(await c.pipeline([
    ["SREM", "s", second, second], ["SCARD", "s"], ["SREM", "s", first, empty], ["TYPE", "s"],
  ]), [1n, 2n, 2n, type("none")]);
  await server.stop();
});

test("millisecond expiration is exact for large deadlines and preserves Redis state transitions", { timeout: 5000 }, async t => {
  const server = await fixture(t);
  const c = await server.start();
  const large = 8000000000000000513n;
  assert.deepEqual(await c.pipeline([
    ["PEXPIRE", "missing", 100], ["PTTL", "missing"], ["PERSIST", "missing"],
    ["SET", "k", "data"], ["PTTL", "k"], ["PERSIST", "k"],
    ["PEXPIRE", "k", 2000], ["PERSIST", "k"], ["PERSIST", "k"], ["PTTL", "k"],
    ["MULTI"], ["SET", "px", "data", "PX", large], ["PTTL", "px"],
    ["PEXPIRE", "k", large], ["PTTL", "k"], ["EXEC"],
  ]), [0n, -2n, 0n, ok, -1n, 0n, 1n, 1n, 0n, -1n,
    ok, queued, queued, queued, queued, [ok, large, 1n, large]]);
  for (const key of ["px", "k"]) {
    const remaining = await c.send("PTTL", key);
    assert.ok(remaining <= large && remaining > large - 5000n, String(remaining));
  }
  assert.deepEqual(await c.pipeline([
    ["PEXPIRE", "px", 0], ["EXISTS", "px"], ["PEXPIRE", "k", -1], ["GET", "k"],
    ["SET", "elapsed", "data", "PX", 20],
  ]), [1n, 0n, 1n, missing, ok]);
  await delay(60);
  assert.deepEqual(await c.pipeline([
    ["GET", "elapsed"], ["PTTL", "elapsed"], ["SET", "elapsed", "new", "NX"],
  ]), [missing, -2n, ok]);
  await server.stop();
});

test("transactions queue results and invalidate watches across clients", { timeout: 5000 }, async t => {
  const server = await fixture(t);
  const c = await server.start();
  const observer = await server.open();
  assert.deepEqual(await c.pipeline([
    ["MULTI"], ["SET", "k", "1"], ["MULTI"], ["GET", "k"], ["MGET", "k", "m"],
    ["LPUSH", "k", "wrong"], ["INCR", "k"],
  ]), [ok, queued, err("ERR MULTI calls can not be nested"), queued, queued, queued, queued]);
  assert.deepEqual(await observer.send("GET", "k"), missing);
  assert.deepEqual(await c.send("EXEC"), [ok, b("1"), [b("1"), missing], wrongType, 2n]);
  assert.deepEqual(await observer.send("GET", "k"), b("2"));
  assert.deepEqual(await c.pipeline([
    ["MULTI"], ["SET", "k", "discarded"], ["DISCARD"], ["GET", "k"],
  ]), [ok, queued, ok, b("2")]);

  assert.deepEqual(await c.pipeline([["WATCH", "k", "missing"], ["MULTI"], ["GET", "k"]]),
    [ok, ok, queued]);
  assert.deepEqual(await observer.send("SET", "k", "external"), ok);
  assert.deepEqual(await c.send("EXEC"), aborted);
  assert.deepEqual(await c.pipeline([["MULTI"], ["GET", "k"], ["EXEC"]]), [ok, queued, [b("external")]]);

  assert.deepEqual(await c.send("WATCH", "k"), ok);
  assert.deepEqual(await observer.send("DEL", "k"), 1n);
  assert.deepEqual(await c.pipeline([["UNWATCH"], ["MULTI"], ["GET", "k"], ["EXEC"]]),
    [ok, ok, queued, [missing]]);

  assert.deepEqual(await observer.send("SET", "watch-ttl", "v", "PX", 200), ok);
  assert.deepEqual(await c.pipeline([["WATCH", "watch-ttl"], ["MULTI"], ["EXISTS", "watch-ttl"]]),
    [ok, ok, queued]);
  await delay(260);
  assert.deepEqual(await c.send("EXEC"), aborted);
  await server.stop();
});

test("a long EXEC uses one time for TTL creation and lookup", { timeout: 10000 }, async t => {
  const server = await fixture(t);
  const c = await server.start();
  const members = Array.from({ length: 40000 }, (_, i) => `member-${i}`);
  assert.deepEqual(await c.pipeline([
    ["MULTI"], ["SET", "short", "live", "PX", 1], ["SADD", "set", ...members],
    ["PTTL", "short"], ["GET", "short"], ["EXEC"],
  ]), [ok, queued, queued, queued, queued, [ok, 40000n, 1n, b("live")]]);
  await delay(20);
  assert.deepEqual(await c.send("PTTL", "short"), -2n);
  await server.stop();
});

test("SAVE is durable before its reply and large deadlines survive restore", { timeout: 5000 }, async t => {
  const server = await fixture(t);
  let c = await server.start();
  const large = 8000000000000000513n;
  assert.deepEqual(await c.pipeline([["SET", "saved", "first", "PX", large], ["SAVE"]]), [ok, ok]);
  await server.stop("SIGKILL");
  c = await server.start();
  assert.deepEqual(await c.send("GET", "saved"), b("first"));
  const ttl = await c.send("PTTL", "saved");
  assert.ok(ttl <= large && ttl > large - 5000n, String(ttl));
  await server.stop();
});

for (const priorSave of [false, true]) {
  test(`SIGTERM restores latest state ${priorSave ? "after SAVE" : "without SAVE"}`, { timeout: 5000 }, async t => {
    const server = await fixture(t);
    let c = await server.start();
    const key = Buffer.from([0, 0xff, 13, 10]);
    const value = Buffer.from([0, 0xfe, 13, 10, 0]);
    const h = Buffer.concat([b("h"), key]);
    const l = Buffer.concat([b("l"), key]);
    const s = Buffer.concat([b("s"), key]);

    assert.deepEqual(await c.pipeline([
      ["SET", key, "original"], ["SET", "gone", "original"],
      ["HSET", h, key, "original"], ["RPUSH", l, "original"], ["SADD", s, "original"],
    ]), [ok, ok, 1n, 1n, 1n]);
    if (priorSave) assert.deepEqual(await c.send("SAVE"), ok);
    assert.deepEqual(await c.pipeline([
      ["SET", key, value], ["DEL", "gone"], ["HSET", h, key, value],
      ["LPOP", l], ["RPUSH", l, key, value], ["SREM", s, "original"], ["SADD", s, value],
      ["SET", "elapsed", "old", "PX", 120], ["SET", "still-live", "new", "PX", 4000],
    ]), [ok, 1n, 0n, b("original"), 2n, 1n, 1n, ok, ok]);
    await server.stop();
    await delay(160);
    c = await server.start();
    assert.deepEqual(await c.pipeline([
      ["GET", key], ["EXISTS", "gone", "elapsed"], ["HGET", h, key], ["LRANGE", l, 0, -1],
      ["SMEMBERS", s], ["GET", "still-live"],
    ]), [value, 0n, value, [key, value], [value], b("new")]);
    const remaining = await c.send("PTTL", "still-live");
    assert.ok(remaining > 0n && remaining <= 3840n, String(remaining));
    await server.stop();
  });
}
