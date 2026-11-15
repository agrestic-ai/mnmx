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
function lookup(key) {
  const item = items.get(key);
  if (item && item.expires && item.expires <= now()) { items.delete(key); return undefined; }
  return item;
}
function expiry(value) {
  const n = Number(value);
  return n === 0 ? 0 : n <= 2592000 ? now() + n : n;
}
const line = s => Buffer.from(s + '\r\n');

net.createServer(socket => {
  let buffer = Buffer.alloc(0), pending = null, closed = false;
  socket.on('error', () => {});
  socket.on('data', chunk => {
    if (closed) return;
    buffer = buffer.length ? Buffer.concat([buffer, chunk]) : chunk;
    while (!closed) {
      if (pending) {
        if (buffer.length < pending.size + 2) break;
        const data = Buffer.from(buffer.subarray(0, pending.size));
        buffer = buffer.subarray(pending.size + 2);
        const {cmd, key, flags, exp, cas, noreply} = pending;
        pending = null;
        const old = lookup(key);
        let response;
        if (cmd === 'add' && old || cmd === 'replace' && !old || (cmd === 'append' || cmd === 'prepend') && !old) response = 'NOT_STORED';
        else if (cmd === 'cas' && !old) response = 'NOT_FOUND';
        else if (cmd === 'cas' && old.cas !== cas) response = 'EXISTS';
        else {
          if (cmd === 'append' || cmd === 'prepend') {
            old.data = cmd === 'append' ? Buffer.concat([old.data, data]) : Buffer.concat([data, old.data]);
            old.cas = token();
          } else items.set(key, {data, flags, expires: expiry(exp), cas: token()});
          response = 'STORED';
        }
        if (!noreply) socket.write(line(response));
        continue;
      }
      const end = buffer.indexOf('\r\n');
      if (end < 0) break;
      const header = buffer.subarray(0, end).toString('ascii');
      buffer = buffer.subarray(end + 2);
      const parts = header.split(' ').filter(Boolean);
      const cmd = parts[0];
      if (['set','add','replace','append','prepend','cas'].includes(cmd)) {
        const isCas = cmd === 'cas';
        pending = {cmd, key: parts[1], flags: Number(parts[2]), exp: parts[3], size: Number(parts[4]), cas: isCas ? BigInt(parts[5]) : null, noreply: parts[isCas ? 6 : 5] === 'noreply'};
      } else if (cmd === 'get' || cmd === 'gets') {
        const out = [];
        for (const key of parts.slice(1)) {
          const item = lookup(key);
          if (item) out.push(line(`VALUE ${key} ${item.flags} ${item.data.length}${cmd === 'gets' ? ' ' + item.cas : ''}`), item.data, line(''));
        }
        out.push(line('END'));
        socket.write(Buffer.concat(out));
      } else if (cmd === 'delete') {
        const item = lookup(parts[1]);
        if (item) items.delete(parts[1]);
        if (parts[2] !== 'noreply') socket.write(line(item ? 'DELETED' : 'NOT_FOUND'));
      } else if (cmd === 'incr' || cmd === 'decr') {
        const item = lookup(parts[1]);
        let response;
        if (!item) response = 'NOT_FOUND';
        else {
          const value = item.data.toString('latin1');
          if (!/^[0-9]+$/.test(value)) response = 'CLIENT_ERROR cannot increment or decrement non-numeric value';
          else {
            const n = BigInt(value), delta = BigInt(parts[2]);
            const result = cmd === 'incr' ? BigInt.asUintN(64, n + delta) : n > delta ? n - delta : 0n;
            item.data = Buffer.from(result.toString());
            item.cas = token();
            response = result.toString();
          }
        }
        if (parts[3] !== 'noreply') socket.write(line(response));
      } else if (cmd === 'flush_all') {
        items.clear();
        if (parts[1] !== 'noreply') socket.write(line('OK'));
      } else if (cmd === 'quit') {
        closed = true;
        socket.end();
      } else socket.write(line('ERROR'));
    }
  });
}).listen(port, host);
