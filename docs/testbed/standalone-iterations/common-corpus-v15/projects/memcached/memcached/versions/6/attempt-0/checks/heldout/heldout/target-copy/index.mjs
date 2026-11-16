import net from 'node:net';

const args = process.argv.slice(2);
let host = '127.0.0.1', port = 11211;
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--host') host = args[++i];
  else if (args[i] === '--port') port = Number(args[++i]);
}
const items = new Map();
let sequence = 0n;
const nextToken = () => ++sequence;
const now = () => Math.floor(Date.now() / 1000);
function lookup(key) {
  const item = items.get(key);
  if (item && item.expiry && item.expiry <= now()) { items.delete(key); return undefined; }
  return item;
}
function expiry(value) {
  const n = Number(value);
  return n === 0 ? 0 : n <= 2592000 ? now() + n : n;
}
const crlf = Buffer.from('\r\n');
const storage = new Set(['set', 'add', 'replace', 'append', 'prepend', 'cas']);

net.createServer(socket => {
  let buffer = Buffer.alloc(0), pending = null, closed = false;
  const reply = (s, quiet = false) => { if (!quiet && !closed) socket.write(s + '\r\n'); };
  function store(p, data) {
    const old = lookup(p.key);
    let result;
    if (p.verb === 'add' && old || p.verb === 'replace' && !old || (p.verb === 'append' || p.verb === 'prepend') && !old) result = 'NOT_STORED';
    else if (p.verb === 'cas' && !old) result = 'NOT_FOUND';
    else if (p.verb === 'cas' && old.token !== p.token) result = 'EXISTS';
    else {
      if (p.verb === 'append' || p.verb === 'prepend') {
        items.set(p.key, { ...old, data: p.verb === 'append' ? Buffer.concat([old.data, data]) : Buffer.concat([data, old.data]), token: nextToken() });
      } else items.set(p.key, { data, flags: p.flags, expiry: expiry(p.exptime), token: nextToken() });
      result = 'STORED';
    }
    reply(result, p.quiet);
  }
  function processBuffer() {
    while (!closed) {
      if (pending) {
        if (buffer.length < pending.bytes + 2) return;
        const data = Buffer.from(buffer.subarray(0, pending.bytes));
        buffer = buffer.subarray(pending.bytes + 2);
        const p = pending; pending = null; store(p, data);
        continue;
      }
      const end = buffer.indexOf(crlf);
      if (end < 0) return;
      const line = buffer.subarray(0, end).toString('ascii');
      buffer = buffer.subarray(end + 2);
      const parts = line.trim().split(/ +/), verb = parts[0];
      if (storage.has(verb)) {
        try {
          pending = { verb, key: parts[1], flags: Number(parts[2]), exptime: parts[3], bytes: Number(parts[4]), token: verb === 'cas' ? BigInt(parts[5]) : null, quiet: parts[verb === 'cas' ? 6 : 5] === 'noreply' };
        } catch { reply('CLIENT_ERROR bad command line format'); }
      } else if (verb === 'get' || verb === 'gets') {
        for (const key of parts.slice(1)) {
          const item = lookup(key);
          if (!item) continue;
          const suffix = verb === 'gets' ? ` ${item.token}` : '';
          socket.write(`VALUE ${key} ${item.flags} ${item.data.length}${suffix}\r\n`);
          socket.write(item.data); socket.write(crlf);
        }
        reply('END');
      } else if (verb === 'delete') {
        const item = lookup(parts[1]);
        if (item) items.delete(parts[1]);
        reply(item ? 'DELETED' : 'NOT_FOUND', parts[2] === 'noreply');
      } else if (verb === 'incr' || verb === 'decr') {
        const item = lookup(parts[1]), quiet = parts[3] === 'noreply';
        if (!item) reply('NOT_FOUND', quiet);
        else {
          const value = item.data.toString('latin1');
          if (!/^\d+$/.test(value)) reply('CLIENT_ERROR cannot increment or decrement non-numeric value', quiet);
          else {
            const current = BigInt(value), delta = BigInt(parts[2]);
            const result = verb === 'incr' ? (current + delta) % (1n << 64n) : current < delta ? 0n : current - delta;
            item.data = Buffer.from(result.toString()); item.token = nextToken();
            reply(result.toString(), quiet);
          }
        }
      } else if (verb === 'flush_all') {
        items.clear(); reply('OK', parts.includes('noreply'));
      } else if (verb === 'quit') {
        closed = true; socket.end();
      } else reply('ERROR');
    }
  }
  socket.on('data', chunk => { buffer = Buffer.concat([buffer, chunk]); processBuffer(); });
  socket.on('error', () => {});
}).listen(port, host);
