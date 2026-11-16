import net from 'node:net';

const args = process.argv.slice(2);
let host = '127.0.0.1', port = 11211;
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--host') host = args[++i];
  else if (args[i] === '--port') port = Number(args[++i]);
}
const items = new Map();
let nextCas = 1n;
const max64 = (1n << 64n) - 1n;
function current(key) {
  const item = items.get(key);
  if (item && item.expires && item.expires <= Math.floor(Date.now() / 1000)) {
    items.delete(key);
    return undefined;
  }
  return item;
}
function expiry(value) {
  const n = Number(value);
  return n === 0 ? 0 : n <= 2592000 ? Math.floor(Date.now() / 1000) + n : n;
}
function token() { return nextCas++; }
const server = net.createServer(socket => {
  let buffer = Buffer.alloc(0), pending = null, closed = false;
  const line = s => socket.write(s + '\r\n');
  function storage(p, data) {
    const old = current(p.key);
    let response;
    if (p.cmd === 'add' && old || p.cmd === 'replace' && !old || (p.cmd === 'append' || p.cmd === 'prepend') && !old) response = 'NOT_STORED';
    else if (p.cmd === 'cas' && !old) response = 'NOT_FOUND';
    else if (p.cmd === 'cas' && old.cas !== p.cas) response = 'EXISTS';
    else {
      if (p.cmd === 'append' || p.cmd === 'prepend') {
        old.data = p.cmd === 'append' ? Buffer.concat([old.data, data]) : Buffer.concat([data, old.data]);
        old.cas = token();
      } else items.set(p.key, { data: Buffer.from(data), flags: p.flags, expires: p.expires, cas: token() });
      response = 'STORED';
    }
    if (!p.noreply) line(response);
  }
  function processBuffer() {
    while (!closed) {
      if (pending) {
        if (buffer.length < pending.bytes + 2) return;
        const data = buffer.subarray(0, pending.bytes);
        buffer = buffer.subarray(pending.bytes + 2);
        const p = pending; pending = null;
        storage(p, data);
        continue;
      }
      const end = buffer.indexOf('\r\n');
      if (end < 0) return;
      const header = buffer.subarray(0, end).toString('ascii');
      buffer = buffer.subarray(end + 2);
      const parts = header.split(' ').filter(Boolean);
      const cmd = parts[0];
      if (['set','add','replace','append','prepend','cas'].includes(cmd)) {
        pending = {cmd, key: parts[1], flags: Number(parts[2]), expires: expiry(parts[3]), bytes: Number(parts[4]), cas: cmd === 'cas' ? BigInt(parts[5]) : null, noreply: parts[cmd === 'cas' ? 6 : 5] === 'noreply'};
      } else if (cmd === 'get' || cmd === 'gets') {
        for (const key of parts.slice(1)) {
          const item = current(key);
          if (!item) continue;
          line(`VALUE ${key} ${item.flags} ${item.data.length}${cmd === 'gets' ? ' ' + item.cas : ''}`);
          socket.write(item.data); socket.write('\r\n');
        }
        line('END');
      } else if (cmd === 'delete') {
        const found = !!current(parts[1]);
        if (found) items.delete(parts[1]);
        if (parts[2] !== 'noreply') line(found ? 'DELETED' : 'NOT_FOUND');
      } else if (cmd === 'incr' || cmd === 'decr') {
        const item = current(parts[1]);
        let response;
        if (!item) response = 'NOT_FOUND';
        else {
          const text = item.data.toString('latin1');
          if (!/^\d+$/.test(text)) response = 'CLIENT_ERROR cannot increment or decrement non-numeric value';
          else {
            const value = BigInt(text), delta = BigInt(parts[2]);
            const result = cmd === 'incr' ? (value + delta) & max64 : value > delta ? value - delta : 0n;
            response = result.toString(); item.data = Buffer.from(response); item.cas = token();
          }
        }
        if (parts[3] !== 'noreply') line(response);
      } else if (cmd === 'flush_all') {
        items.clear();
        if (parts[1] !== 'noreply') line('OK');
      } else if (cmd === 'quit') {
        closed = true; socket.end();
      } else line('ERROR');
    }
  }
  socket.on('data', chunk => { buffer = buffer.length ? Buffer.concat([buffer, chunk]) : chunk; processBuffer(); });
  socket.on('error', () => {});
});
server.listen(port, host);
