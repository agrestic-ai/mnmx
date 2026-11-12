import { List } from "./database.mjs";
import { error, nullArray, simple } from "./resp.mjs";

const MIN_INT = -(2n ** 63n);
const MAX_INT = 2n ** 63n - 1n;
const OK = simple("OK");
const QUEUED = simple("QUEUED");
const id = bytes => bytes.toString("base64");
const bytes = key => Buffer.from(key, "base64");
const token = value => value.toString("latin1").replace(/[A-Z]/g, char => char.toLowerCase());

class CommandError extends Error {}

function fail(message) {
  throw new CommandError(message);
}

function integer(buffer) {
  const message = "ERR value is not an integer or out of range";
  if (buffer.length > 20) fail(message);
  const text = buffer.toString("latin1");
  if (!/^(?:0|-?[1-9][0-9]*)(?![\s\S])/.test(text)) fail(message);
  const value = BigInt(text);
  if (value < MIN_INT || value > MAX_INT) fail(message);
  return value;
}

function typed(db, key, now, type) {
  const entry = db.get(key, now);
  if (entry && entry.type !== type) {
    fail("WRONGTYPE Operation against a key holding the wrong kind of value");
  }
  return entry;
}

function setString(db, [key, value, ...options], now) {
  let condition;
  let expiresAt = null;
  for (let i = 0; i < options.length; i++) {
    const option = token(options[i]);
    if ((option === "nx" || option === "xx") && condition === undefined) {
      condition = option;
    } else if (option === "px" && expiresAt === null && i + 1 < options.length) {
      const ttl = integer(options[++i]);
      expiresAt = now + ttl;
      if (ttl <= 0n || expiresAt > MAX_INT) fail("ERR invalid expire time in 'set' command");
    } else {
      fail("ERR syntax error");
    }
  }

  const name = id(key);
  const existing = db.get(name, now);
  if ((condition === "nx" && existing) || (condition === "xx" && !existing)) return null;
  db.set(name, "string", value, expiresAt);
  return OK;
}

function increment(db, [key], now) {
  const name = id(key);
  const existing = typed(db, name, now, "string");
  const value = existing ? integer(existing.value) : 0n;
  if (value === MAX_INT) fail("ERR increment or decrement would overflow");
  const next = value + 1n;
  db.set(name, "string", Buffer.from(next.toString()), existing?.expiresAt);
  return next;
}

function setHash(db, [key, ...fields], now) {
  const name = id(key);
  const existing = typed(db, name, now, "hash");
  const hash = existing?.value ?? new Map();
  let count = 0;
  for (let i = 0; i < fields.length; i += 2) {
    const field = id(fields[i]);
    if (!hash.has(field)) count++;
    hash.set(field, fields[i + 1]);
  }
  if (existing) db.changed(name);
  else db.set(name, "hash", hash);
  return count;
}

function getHash(db, [key], now) {
  const hash = typed(db, id(key), now, "hash")?.value;
  const result = [];
  for (const [field, value] of hash ?? []) result.push(bytes(field), value);
  return result;
}

function removeMembers(type) {
  return (db, [key, ...members], now) => {
    const name = id(key);
    const value = typed(db, name, now, type)?.value;
    if (!value) return 0;

    let removed = 0;
    for (const member of members) {
      if (value.delete(id(member))) removed++;
    }
    if (value.size === 0) db.delete(name);
    else if (removed > 0) db.changed(name);
    return removed;
  };
}

function pushList(left) {
  return (db, [key, ...elements], now) => {
    const name = id(key);
    const existing = typed(db, name, now, "list");
    const list = existing?.value ?? new List();
    for (const element of elements) {
      if (left) list.pushLeft(element);
      else list.pushRight(element);
    }
    if (existing) db.changed(name);
    else db.set(name, "list", list);
    return list.length;
  };
}

function listRange(db, [key, startArg, endArg], now) {
  let start = integer(startArg);
  let end = integer(endArg);
  const list = typed(db, id(key), now, "list")?.value;
  if (!list) return [];

  const length = BigInt(list.length);
  if (start < 0n) start += length;
  if (end < 0n) end += length;
  if (start < 0n) start = 0n;
  if (end >= length) end = length - 1n;
  if (start > end) return [];
  return list.range(Number(start), Number(end + 1n));
}

function popList(left) {
  return (db, [key], now) => {
    const name = id(key);
    const list = typed(db, name, now, "list")?.value;
    if (!list) return null;
    const element = left ? list.popLeft() : list.popRight();
    if (list.length === 0) db.delete(name);
    else db.changed(name);
    return element;
  };
}

function addSet(db, [key, ...members], now) {
  const name = id(key);
  const existing = typed(db, name, now, "set");
  const set = existing?.value ?? new Set();
  const size = set.size;
  for (const member of members) set.add(id(member));
  if (!existing) db.set(name, "set", set);
  else if (set.size !== size) db.changed(name);
  return set.size - size;
}

function expire(db, [key, duration], now) {
  const expiresAt = now + integer(duration);
  if (expiresAt > MAX_INT) fail("ERR invalid expire time in 'pexpire' command");
  const name = id(key);
  const entry = db.get(name, now);
  if (!entry) return 0;
  if (expiresAt <= now) {
    db.delete(name);
  } else {
    entry.expiresAt = expiresAt;
    db.changed(name);
  }
  return 1;
}

function ttl(db, [key], now) {
  const entry = db.get(id(key), now);
  if (!entry) return -2;
  if (entry.expiresAt === null) return -1;
  return entry.expiresAt - now;
}

function persist(db, [key], now) {
  const name = id(key);
  const entry = db.get(name, now);
  if (!entry || entry.expiresAt === null) return 0;
  entry.expiresAt = null;
  db.changed(name);
  return 1;
}

function save(db, _args, now) {
  try {
    db.save(now);
    return OK;
  } catch (cause) {
    console.error("Snapshot write failed:", cause);
    return error("ERR save failed");
  }
}

function multi(_db, _args, _now, client) {
  if (client.queue) fail("ERR MULTI calls can not be nested");
  client.queue = [];
  client.queueDirty = false;
  return OK;
}

function discard(db, _args, _now, client) {
  if (!client.queue) fail("ERR DISCARD without MULTI");
  client.queue = null;
  db.unwatch(client);
  return OK;
}

function watch(db, args, now, client) {
  if (client.queue) fail("ERR WATCH inside MULTI is not allowed");
  db.watch(client, args.map(id), now);
  return OK;
}

function unwatch(db, _args, _now, client) {
  db.unwatch(client);
  return OK;
}

function exec(db, _args, now, client) {
  if (!client.queue) fail("ERR EXEC without MULTI");
  for (const key of client.watches) db.get(key, now);

  const { queue, queueDirty, watchDirty } = client;
  client.queue = null;
  db.unwatch(client);
  if (queueDirty) return error("EXECABORT Transaction discarded because of previous errors.");
  if (watchDirty) return nullArray;
  return queue.map(({ run, args }) => invoke(run, db, args, now, client));
}

const commands = {
  ping: [0, 1, (_db, [message]) => message ?? simple("PONG")],
  echo: [1, 1, (_db, [message]) => message],
  set: [2, Infinity, setString],
  get: [1, 1, (db, [key], now) => typed(db, id(key), now, "string")?.value ?? null],
  mset: [2, Infinity, (db, args) => {
    for (let i = 0; i < args.length; i += 2) {
      db.set(id(args[i]), "string", args[i + 1]);
    }
    return OK;
  }, args => args.length % 2 === 0],
  mget: [1, Infinity, (db, args, now) => args.map(key => {
    const entry = db.get(id(key), now);
    return entry?.type === "string" ? entry.value : null;
  })],
  incr: [1, 1, increment],
  del: [1, Infinity, (db, args, now) => {
    let count = 0;
    for (const key of args.map(id)) {
      if (db.get(key, now) && db.delete(key)) count++;
    }
    return count;
  }],
  exists: [1, Infinity, (db, args, now) => {
    let count = 0;
    for (const key of args) {
      if (db.get(id(key), now)) count++;
    }
    return count;
  }],
  type: [1, 1, (db, [key], now) => simple(db.get(id(key), now)?.type ?? "none")],
  hset: [3, Infinity, setHash, args => args.length % 2 === 1],
  hget: [2, 2, (db, [key, field], now) =>
    typed(db, id(key), now, "hash")?.value.get(id(field)) ?? null],
  hgetall: [1, 1, getHash],
  hdel: [2, Infinity, removeMembers("hash")],
  lpush: [2, Infinity, pushList(true)],
  rpush: [2, Infinity, pushList(false)],
  lrange: [3, 3, listRange],
  lpop: [1, 1, popList(true)],
  rpop: [1, 1, popList(false)],
  sadd: [2, Infinity, addSet],
  srem: [2, Infinity, removeMembers("set")],
  scard: [1, 1, (db, [key], now) => typed(db, id(key), now, "set")?.value.size ?? 0],
  smembers: [1, 1, (db, [key], now) =>
    Array.from(typed(db, id(key), now, "set")?.value ?? [], bytes)],
  pexpire: [2, 2, expire],
  pttl: [1, 1, ttl],
  persist: [1, 1, persist],
  save: [0, 0, save],
  multi: [0, 0, multi],
  exec: [0, 0, exec],
  discard: [0, 0, discard],
  watch: [1, Infinity, watch],
  unwatch: [0, 0, unwatch],
};

const controls = new Set(["multi", "exec", "discard", "watch"]);

export function runCommand(db, client, [command, ...args], now) {
  const name = token(command);
  if (!Object.hasOwn(commands, name)) {
    if (client.queue) client.queueDirty = true;
    const safeName = name.replace(/[\r\n]/g, " ");
    return error(`ERR unknown command '${safeName}'`);
  }
  const [min, max, run, check] = commands[name];
  if (args.length < min || args.length > max || (check && !check(args))) {
    if (client.queue) client.queueDirty = true;
    return error(`ERR wrong number of arguments for '${name}' command`);
  }
  if (client.queue && !controls.has(name)) {
    client.queue.push({ run, args });
    return QUEUED;
  }
  return invoke(run, db, args, now, client);
}

function invoke(run, db, args, now, client) {
  try {
    return run(db, args, now, client);
  } catch (cause) {
    if (cause instanceof CommandError) return error(cause.message);
    throw cause;
  }
}
