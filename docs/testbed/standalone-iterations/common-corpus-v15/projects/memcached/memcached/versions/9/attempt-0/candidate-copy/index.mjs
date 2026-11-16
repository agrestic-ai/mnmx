import net from 'node:net';

const args = process.argv.slice(2);
let host = '127.0.0.1', port = 11211;
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--host') host = args[++i];
  else if (args[i] === '--port') port = Number(args[++i]);
}
const items = new Map();
let sequence = 0n;
const nextCas = () => (++sequence).toString();
const now = () => Math.floor(Date.now() / 1000);
function lookup(key) {
  const item = items.get(key);
  if (item && item.expiry && item.expiry <= now()) {
    items.delete(key);
    return undefined;
  }
  return item;
}
function expiration(raw) {
  const n = Number(raw);
  return n === 0 ? 0 : n <= 2592000 ? now() + n : n;
}
const server = net.createServer(socket => {
  let buffer = Buffer.alloc(0), pending = null, stopped = false;
  const write = s => socket.write(s);
  const reply = (s, silent) => { if (!silent) write(s + '\r\n'); };
  function store(p, data) {
    const old = lookup(p.key);
    if (p.verb === 'add' && old || p.verb === 'replace' && !old || (p.verb === 'append' || p.verb === 'prepend') && !old) {
      reply('NOT_STORED', p.silent); return;
    }
    if (p.verb === 'cas') {
      if (!old) { reply('NOT_FOUND', p.silent); return; }
      if (BigInt(p.token) !== BigInt(old.cas)) { reply('EXISTS', p.silent); return; }
    }
    let item;
    if (p.verb === 'append' || p.verb === 'prepend') {
      item = { ...old, data: p.verb === 'append' ? Buffer.concat([old.data, data]) : Buffer.concat([data, old.data]), cas: nextCas() };
    } else {
      item = { data: Buffer.from(data), flags: Number(p.flags).toString(), expiry: expiration(p.expiry), cas: nextCas() };
    }
    items.set(p.key, item);
    reply('STORED', p.silent);
  }
  function processBuffer() {
    while (!stopped) {
      if (pending) {
        if (buffer.length < pending.bytes + 2) return;
        const data = buffer.subarray(0, pending.bytes);
        buffer = buffer.subarray(pending.bytes + 2);
        const p = pending; pending = null;
        store(p, data);
        continue;
      }
      const end = buffer.indexOf('\r\n');
      if (end < 0) return;
      const line = buffer.subarray(0, end).toString('ascii');
      buffer = buffer.subarray(end + 2);
      const parts = line.split(' ').filter(Boolean);
      const verb = parts[0];
      if (['set', 'add', 'replace', 'append', 'prepend', 'cas'].includes(verb)) {
        pending = { verb, key: parts[1], flags: parts[2], expiry: parts[3], bytes: Number(parts[4]), token: parts[5], silent: parts[verb === 'cas' ? 6 : 5] === 'noreply' };
      } else if (verb === 'get' || verb === 'gets') {
        for (const key of parts.slice(1)) {
          const item = lookup(key);
          if (item) {
            write(`VALUE ${key} ${item.flags} ${item.data.length}${verb === 'gets' ? ' ' + item.cas : ''}\r\n`);
            write(item.data); write('\r\n');
          }
        }
        write('END\r\n');
      } else if (verb === 'delete') {
        const item = lookup(parts[1]);
        if (item) items.delete(parts[1]);
        reply(item ? 'DELETED' : 'NOT_FOUND', parts[2] === 'noreply');
      } else if (verb === 'incr' || verb === 'decr') {
        const item = lookup(parts[1]), silent = parts[3] === 'noreply';
        if (!item) reply('NOT_FOUND', silent);
        else {
          const value = item.data.toString('latin1');
          if (!/^[0-9]+$/.test(value)) reply('CLIENT_ERROR cannot increment or decrement non-numeric value', silent);
          else {
            const a = BigInt(value), b = BigInt(parts[2]);
            const result = verb === 'incr' ? (a + b) % (1n << 64n) : a > b ? a - b : 0n;
            item.data = Buffer.from(result.toString()); item.cas = nextCas();
            reply(result.toString(), silent);
          }
        }
      } else if (verb === 'flush_all') {
        items.clear(); reply('OK', parts[1] === 'noreply');
      } else if (verb === 'quit') {
        stopped = true; socket.end();
      } else reply('ERROR', false);
    }
  }
  socket.on('data', chunk => { buffer = Buffer.concat([buffer, chunk]); processBuffer(); });
  socket.on('error', () => {});
});
server.listen(port, host);
