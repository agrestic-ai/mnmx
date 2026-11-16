import net from 'node:net';

const args = process.argv.slice(2);
let host = '127.0.0.1', port = 11211;
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--host') host = args[++i];
  else if (args[i] === '--port') port = Number(args[++i]);
}
const items = new Map();
let serial = 0n;
const nextCas = () => (++serial).toString();
function lookup(key) {
  const item = items.get(key);
  if (item && item.expiry !== 0 && item.expiry <= Math.floor(Date.now() / 1000)) {
    items.delete(key);
    return undefined;
  }
  return item;
}
function expiry(value) {
  const n = Number(value);
  return n === 0 ? 0 : n <= 2592000 ? Math.floor(Date.now() / 1000) + n : n;
}
const crlf = Buffer.from('\r\n');
const storage = new Set(['set', 'add', 'replace', 'append', 'prepend', 'cas']);
net.createServer(socket => {
  let buffer = Buffer.alloc(0), pending = null, closed = false;
  const reply = text => { if (!closed) socket.write(text + '\r\n'); };
  function store(p, data) {
    const current = lookup(p.key);
    let result;
    if (p.command === 'add' && current) result = 'NOT_STORED';
    else if ((p.command === 'replace' || p.command === 'append' || p.command === 'prepend') && !current) result = 'NOT_STORED';
    else if (p.command === 'cas' && !current) result = 'NOT_FOUND';
    else if (p.command === 'cas' && BigInt(p.token) !== BigInt(current.cas)) result = 'EXISTS';
    else {
      if (p.command === 'append' || p.command === 'prepend') {
        current.data = p.command === 'append' ? Buffer.concat([current.data, data]) : Buffer.concat([data, current.data]);
        current.cas = nextCas();
      } else {
        items.set(p.key, {data: Buffer.from(data), flags: Number(p.flags), expiry: expiry(p.exptime), cas: nextCas()});
      }
      result = 'STORED';
    }
    if (!p.noreply) reply(result);
  }
  function processBuffer() {
    while (!closed) {
      if (pending) {
        if (buffer.length < pending.bytes + 2) return;
        const data = buffer.subarray(0, pending.bytes);
        buffer = buffer.subarray(pending.bytes + 2);
        const p = pending; pending = null;
        store(p, data);
        continue;
      }
      const end = buffer.indexOf(crlf);
      if (end < 0) return;
      const line = buffer.subarray(0, end).toString('latin1');
      buffer = buffer.subarray(end + 2);
      const parts = line.split(' ').filter(Boolean);
      const command = parts[0];
      if (storage.has(command)) {
        pending = {command, key: parts[1], flags: parts[2], exptime: parts[3], bytes: Number(parts[4]), token: parts[5], noreply: parts[command === 'cas' ? 6 : 5] === 'noreply'};
      } else if (command === 'get' || command === 'gets') {
        for (const key of parts.slice(1)) {
          const item = lookup(key);
          if (!item) continue;
          socket.write(`VALUE ${key} ${item.flags} ${item.data.length}${command === 'gets' ? ' ' + item.cas : ''}\r\n`);
          socket.write(item.data); socket.write(crlf);
        }
        reply('END');
      } else if (command === 'delete') {
        const found = lookup(parts[1]);
        if (found) items.delete(parts[1]);
        if (parts[2] !== 'noreply') reply(found ? 'DELETED' : 'NOT_FOUND');
      } else if (command === 'incr' || command === 'decr') {
        const item = lookup(parts[1]);
        let result;
        if (!item) result = 'NOT_FOUND';
        else {
          const value = item.data.toString('latin1');
          if (!/^\d+$/.test(value)) result = 'CLIENT_ERROR cannot increment or decrement non-numeric value';
          else {
            const n = BigInt(value), delta = BigInt(parts[2]);
            const v = command === 'incr' ? (n + delta) % (1n << 64n) : n > delta ? n - delta : 0n;
            result = v.toString(); item.data = Buffer.from(result); item.cas = nextCas();
          }
        }
        if (parts[3] !== 'noreply') reply(result);
      } else if (command === 'flush_all') {
        items.clear();
        if (!parts.includes('noreply')) reply('OK');
      } else if (command === 'quit') {
        closed = true; socket.end();
      } else reply('ERROR');
    }
  }
  socket.on('data', chunk => { buffer = buffer.length ? Buffer.concat([buffer, chunk]) : chunk; processBuffer(); });
  socket.on('error', () => {});
}).listen(port, host);
