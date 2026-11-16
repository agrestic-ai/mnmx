import net from 'node:net';

const args = process.argv.slice(2);
let host = '127.0.0.1', port = 11211;
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--host') host = args[++i];
  else if (args[i] === '--port') port = Number(args[++i]);
}
const items = new Map();
let nextCas = 1n;
const token = () => nextCas++;
const now = () => Math.floor(Date.now() / 1000);
function expiry(n) { n = Number(n); return n === 0 ? 0 : n <= 2592000 ? now() + n : n; }
function lookup(key) {
  const item = items.get(key);
  if (item && item.expiry && item.expiry <= now()) { items.delete(key); return undefined; }
  return item;
}
const line = s => Buffer.from(s + '\r\n', 'ascii');
const server = net.createServer(socket => {
  let buffer = Buffer.alloc(0), pending = null, closed = false;
  socket.on('error', () => {});
  const reply = (s, quiet = false) => { if (!quiet && !closed) socket.write(line(s)); };
  function store(p, data) {
    const old = lookup(p.key);
    if (p.verb === 'add' && old || p.verb === 'replace' && !old || (p.verb === 'append' || p.verb === 'prepend') && !old) return reply('NOT_STORED', p.quiet);
    if (p.verb === 'cas') {
      if (!old) return reply('NOT_FOUND', p.quiet);
      if (old.cas !== p.cas) return reply('EXISTS', p.quiet);
    }
    let item;
    if (p.verb === 'append' || p.verb === 'prepend') {
      item = { ...old, data: p.verb === 'append' ? Buffer.concat([old.data, data]) : Buffer.concat([data, old.data]), cas: token() };
    } else item = { data, flags: p.flags, expiry: p.expiry, cas: token() };
    items.set(p.key, item);
    reply('STORED', p.quiet);
  }
  function command(header) {
    const parts = header.toString('ascii').split(' ').filter(Boolean);
    const verb = parts[0];
    if (['set','add','replace','append','prepend','cas'].includes(verb)) {
      const casCommand = verb === 'cas';
      pending = { verb, key: parts[1], flags: Number(parts[2]), expiry: expiry(parts[3]), size: Number(parts[4]), cas: casCommand ? BigInt(parts[5]) : null, quiet: parts[casCommand ? 6 : 5] === 'noreply' };
    } else if (verb === 'get' || verb === 'gets') {
      const chunks = [];
      for (const key of parts.slice(1)) {
        const item = lookup(key);
        if (item) chunks.push(line(`VALUE ${key} ${item.flags} ${item.data.length}${verb === 'gets' ? ' ' + item.cas : ''}`), item.data, line(''));
      }
      chunks.push(line('END')); socket.write(Buffer.concat(chunks));
    } else if (verb === 'delete') {
      const old = lookup(parts[1]); if (old) items.delete(parts[1]);
      reply(old ? 'DELETED' : 'NOT_FOUND', parts[2] === 'noreply');
    } else if (verb === 'incr' || verb === 'decr') {
      const old = lookup(parts[1]), quiet = parts[3] === 'noreply';
      if (!old) return reply('NOT_FOUND', quiet);
      const value = old.data.toString('latin1');
      if (!/^\d+$/.test(value)) return reply('CLIENT_ERROR cannot increment or decrement non-numeric value', quiet);
      const x = BigInt(value), amount = BigInt(parts[2]);
      const result = verb === 'incr' ? (x + amount) % (1n << 64n) : x > amount ? x - amount : 0n;
      old.data = Buffer.from(result.toString()); old.cas = token();
      reply(result.toString(), quiet);
    } else if (verb === 'flush_all') {
      items.clear(); reply('OK', parts[1] === 'noreply');
    } else if (verb === 'quit') { closed = true; socket.end(); }
    else reply('ERROR');
  }
  socket.on('data', chunk => {
    buffer = Buffer.concat([buffer, chunk]);
    try {
      while (!closed) {
        if (pending) {
          if (buffer.length < pending.size + 2) break;
          const data = Buffer.from(buffer.subarray(0, pending.size));
          buffer = buffer.subarray(pending.size + 2);
          const p = pending; pending = null; store(p, data);
        } else {
          const end = buffer.indexOf('\r\n'); if (end < 0) break;
          const header = buffer.subarray(0, end); buffer = buffer.subarray(end + 2); command(header);
        }
      }
    } catch { closed = true; socket.destroy(); }
  });
});
server.listen(port, host);
