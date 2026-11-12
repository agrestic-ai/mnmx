import { nullArray, ReplyError } from './protocol.mjs';

const MIN_INT = -(1n << 63n);
const MAX_INT = (1n << 63n) - 1n;
const INTEGER_ERROR = 'ERR value is not an integer or out of range';

function parseInteger(bytes) {
  if (bytes.length > 20) throw new ReplyError(INTEGER_ERROR);
  const input = bytes.toString('latin1');
  if (!/^(?:0|-?[1-9][0-9]*)$/.test(input)) {
    throw new ReplyError(INTEGER_ERROR);
  }
  const integer = BigInt(input);
  if (integer < MIN_INT || integer > MAX_INT) throw new ReplyError(INTEGER_ERROR);
  return integer;
}

function keyOf(bytes) {
  return bytes.toString('latin1');
}

function bytesOf(key) {
  return Buffer.from(key, 'latin1');
}

function get(db, now, key, type) {
  const record = db.get(key, now);
  if (record && record.type !== type) {
    throw new ReplyError('WRONGTYPE Operation against a key holding the wrong kind of value');
  }
  return record;
}

function syntaxError() {
  throw new ReplyError('ERR syntax error');
}

function expiryTime(now, milliseconds, command) {
  const deadline = now + milliseconds;
  if (deadline > MAX_INT || (command === 'set' && milliseconds <= 0n)) {
    throw new ReplyError(`ERR invalid expire time in '${command}' command`);
  }
  return deadline;
}

function set(db, now, [rawKey, value, ...options]) {
  let condition = null;
  let deadline = null;
  for (let i = 0; i < options.length; i++) {
    const option = keyOf(options[i]).toLowerCase();
    switch (option) {
      case 'nx':
      case 'xx':
        if (condition !== null && condition !== option) syntaxError();
        condition = option;
        break;
      case 'px':
        if (++i >= options.length) syntaxError();
        deadline = expiryTime(now, parseInteger(options[i]), 'set');
        break;
      default:
        syntaxError();
    }
  }
  const key = keyOf(rawKey);
  const record = db.get(key, now);
  if ((condition === 'nx' && record) || (condition === 'xx' && !record)) return null;
  db.replace(key, 'string', value, deadline);
  return 'OK';
}

function mset(db, now, args) {
  for (let i = 0; i < args.length; i += 2) {
    db.replace(keyOf(args[i]), 'string', args[i + 1]);
  }
  return 'OK';
}

function mget(db, now, keys) {
  return keys.map(rawKey => {
    const record = db.get(keyOf(rawKey), now);
    return record?.type === 'string' ? record.value : null;
  });
}

function incr(db, now, [rawKey]) {
  const key = keyOf(rawKey);
  const record = get(db, now, key, 'string');
  const integer = record ? parseInteger(record.value) : 0n;
  if (integer === MAX_INT) throw new ReplyError('ERR increment or decrement would overflow');
  const next = integer + 1n;
  db.replace(key, 'string', Buffer.from(next.toString()), record?.deadline);
  return next;
}

function del(db, now, keys) {
  let removed = 0;
  for (const bytes of keys) {
    const key = keyOf(bytes);
    if (db.get(key, now) && db.delete(key)) removed++;
  }
  return removed;
}

function exists(db, now, keys) {
  let count = 0;
  for (const bytes of keys) {
    if (db.get(keyOf(bytes), now)) count++;
  }
  return count;
}

function hset(db, now, [rawKey, ...args]) {
  const key = keyOf(rawKey);
  const record = get(db, now, key, 'hash');
  const hash = record?.value ?? new Map();
  let added = 0;
  for (let i = 0; i < args.length; i += 2) {
    const field = keyOf(args[i]);
    if (!hash.has(field)) added++;
    hash.set(field, args[i + 1]);
  }
  if (record) db.changed(key);
  else db.replace(key, 'hash', hash);
  return added;
}

function hgetall(db, now, [rawKey]) {
  const hash = get(db, now, keyOf(rawKey), 'hash')?.value;
  const result = [];
  for (const [field, value] of hash ?? []) result.push(bytesOf(field), value);
  return result;
}

function removeMembers(db, now, [rawKey, ...members], type) {
  const key = keyOf(rawKey);
  const record = get(db, now, key, type);
  if (!record) return 0;
  let removed = 0;
  for (const member of members) {
    if (record.value.delete(keyOf(member))) removed++;
  }
  if (record.value.size === 0) db.delete(key);
  else if (removed > 0) db.changed(key);
  return removed;
}

function push(db, now, [rawKey, ...elements], left) {
  const key = keyOf(rawKey);
  const record = get(db, now, key, 'list');
  if (left) elements.reverse();
  if (!record) {
    db.replace(key, 'list', elements);
    return elements.length;
  }
  if (left) {
    record.value = elements.concat(record.value);
  } else {
    for (const element of elements) record.value.push(element);
  }
  db.changed(key);
  return record.value.length;
}

function lrange(db, now, [rawKey, first, last]) {
  let start = parseInteger(first);
  let end = parseInteger(last);
  const record = get(db, now, keyOf(rawKey), 'list');
  if (!record) return [];
  const length = BigInt(record.value.length);
  if (start < 0n) start += length;
  if (end < 0n) end += length;
  if (start < 0n) start = 0n;
  if (end >= length) end = length - 1n;
  if (start > end) return [];
  return record.value.slice(Number(start), Number(end + 1n));
}

function pop(db, now, [rawKey], left) {
  const key = keyOf(rawKey);
  const record = get(db, now, key, 'list');
  if (!record) return null;
  const value = left ? record.value.shift() : record.value.pop();
  if (record.value.length === 0) db.delete(key);
  else db.changed(key);
  return value;
}

function sadd(db, now, [rawKey, ...members]) {
  const key = keyOf(rawKey);
  const record = get(db, now, key, 'set');
  const set = record?.value ?? new Set();
  const before = set.size;
  for (const member of members) set.add(keyOf(member));
  if (!record) db.replace(key, 'set', set);
  else if (set.size !== before) db.changed(key);
  return set.size - before;
}

function pexpire(db, now, [rawKey, milliseconds]) {
  const deadline = expiryTime(now, parseInteger(milliseconds), 'pexpire');
  const key = keyOf(rawKey);
  const record = db.get(key, now);
  if (!record) return 0;
  if (deadline <= now) db.delete(key);
  else {
    record.deadline = deadline;
    db.changed(key);
  }
  return 1;
}

function pttl(db, now, [rawKey]) {
  const record = db.get(keyOf(rawKey), now);
  if (!record) return -2;
  return record.deadline === null ? -1 : record.deadline - now;
}

function persist(db, now, [rawKey]) {
  const key = keyOf(rawKey);
  const record = db.get(key, now);
  if (!record || record.deadline === null) return 0;
  record.deadline = null;
  db.changed(key);
  return 1;
}

function save(db, now) {
  try {
    db.save(now);
    return 'OK';
  } catch (error) {
    console.error('SAVE failed:', error.message);
    throw new ReplyError('ERR could not write snapshot');
  }
}

// Arity refers to the number of arguments after the command name.
const commands = new Map(Object.entries({
  ping: [0, 1, (db, now, [message]) => message ?? 'PONG'],
  echo: [1, 1, (db, now, [message]) => message],
  set: [2, Infinity, set],
  get: [1, 1, (db, now, [key]) => get(db, now, keyOf(key), 'string')?.value ?? null],
  mset: [2, Infinity, mset, 0],
  mget: [1, Infinity, mget],
  incr: [1, 1, incr],
  del: [1, Infinity, del],
  exists: [1, Infinity, exists],
  type: [1, 1, (db, now, [key]) => db.get(keyOf(key), now)?.type ?? 'none'],
  hset: [3, Infinity, hset, 1],
  hget: [2, 2, (db, now, [key, field]) =>
    get(db, now, keyOf(key), 'hash')?.value.get(keyOf(field)) ?? null],
  hgetall: [1, 1, hgetall],
  hdel: [2, Infinity, (db, now, args) => removeMembers(db, now, args, 'hash')],
  lpush: [2, Infinity, (db, now, args) => push(db, now, args, true)],
  rpush: [2, Infinity, (db, now, args) => push(db, now, args, false)],
  lrange: [3, 3, lrange],
  lpop: [1, 1, (db, now, args) => pop(db, now, args, true)],
  rpop: [1, 1, (db, now, args) => pop(db, now, args, false)],
  sadd: [2, Infinity, sadd],
  srem: [2, Infinity, (db, now, args) => removeMembers(db, now, args, 'set')],
  scard: [1, 1, (db, now, [key]) => get(db, now, keyOf(key), 'set')?.value.size ?? 0],
  smembers: [1, 1, (db, now, [key]) =>
    Array.from(get(db, now, keyOf(key), 'set')?.value ?? [], bytesOf)],
  pexpire: [2, 2, pexpire],
  pttl: [1, 1, pttl],
  persist: [1, 1, persist],
  multi: [0, 0],
  exec: [0, 0],
  discard: [0, 0],
  watch: [1, Infinity],
  unwatch: [0, 0, (db, now, args, client) => {
    db.unwatch(client);
    return 'OK';
  }],
  save: [0, 0, save],
}));

function run(handler, db, now, args, client) {
  try {
    return handler(db, now, args, client);
  } catch (error) {
    if (error instanceof ReplyError) return error;
    throw error;
  }
}

export function execute(db, client, [command, ...args]) {
  const name = keyOf(command).toLowerCase();
  const definition = commands.get(name);
  if (!definition) {
    if (client.queue) client.queueDirty = true;
    const safeName = name.replace(/[\r\n\0]/g, '?');
    return new ReplyError(`ERR unknown command '${safeName}'`);
  }
  const [minimum, maximum, handler, parity] = definition;
  if (args.length < minimum || args.length > maximum ||
      (parity !== undefined && args.length % 2 !== parity)) {
    if (client.queue) client.queueDirty = true;
    return new ReplyError(`ERR wrong number of arguments for '${name}' command`);
  }

  const now = BigInt(Date.now());
  switch (name) {
    case 'multi':
      if (client.queue) return new ReplyError('ERR MULTI calls can not be nested');
      client.queue = [];
      client.queueDirty = false;
      return 'OK';
    case 'exec': {
      if (!client.queue) return new ReplyError('ERR EXEC without MULTI');
      const queue = client.queue;
      const queueDirty = client.queueDirty;
      const watchDirty = db.checkWatches(client, now);
      resetTransaction(db, client);
      if (queueDirty) return new ReplyError('EXECABORT Transaction discarded because of previous errors.');
      if (watchDirty) return nullArray;
      // Use one logical time for the entire transaction.
      return queue.map(([queued, parameters]) => run(queued, db, now, parameters, client));
    }
    case 'discard':
      if (!client.queue) return new ReplyError('ERR DISCARD without MULTI');
      resetTransaction(db, client);
      return 'OK';
    case 'watch':
      if (client.queue) return new ReplyError('ERR WATCH inside MULTI is not allowed');
      for (const key of args) db.watch(client, keyOf(key), now);
      return 'OK';
    default:
      if (client.queue) {
        client.queue.push([handler, args]);
        return 'QUEUED';
      }
      return run(handler, db, now, args, client);
  }
}

function resetTransaction(db, client) {
  client.queue = null;
  client.queueDirty = false;
  db.unwatch(client);
}
