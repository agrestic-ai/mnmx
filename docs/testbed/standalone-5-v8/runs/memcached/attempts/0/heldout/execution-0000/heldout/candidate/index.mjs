import net from 'node:net';

const args = process.argv.slice(2);
let host = '127.0.0.1', port = 11211;
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--host') host = args[++i];
  else if (args[i] === '--port') port = Number(args[++i]);
}
const items = new Map();
let sequence = 0n;
const token = () => (++sequence).toString();
const now = () => Math.floor(Date.now() / 1000);
function lookup(key) {
  const item = items.get(key);
  if (item && item.expires !== 0 && item.expires <= now()) {
    items.delete(key);
    return undefined;
  }
  return item;
}
function expiry(value) {
  const n = Number(value);
  return n === 0 ? 0 : n <= 2592000 ? now() + n : n;
}
const line = (socket, value) => socket.write(value + '\r\n');
const storage = new Set(['set', 'add', 'replace', 'append', 'prepend', 'cas']);

net.createServer(socket => {
  let buffer = Buffer.alloc(0), pending = null, closed = false;
  socket.on('error', () => {});
  socket.on('data', chunk => {
    if (closed) return;
    buffer = Buffer.concat([buffer, chunk]);
    while (!closed) {
      if (pending) {
        if (buffer.length < pending.bytes + 2) break;
        const data = Buffer.from(buffer.subarray(0, pending.bytes));
        buffer = buffer.subarray(pending.bytes + 2);
        const { command, key, flags, exptime, cas, noreply } = pending;
        pending = null;
        const old = lookup(key);
        let result;
        if (command === 'add' && old || command === 'replace' && !old || (command === 'append' || command === 'prepend') && !old) result = 'NOT_STORED';
        else if (command === 'cas' && !old) result = 'NOT_FOUND';
        else if (command === 'cas' && BigInt(cas) !== BigInt(old.cas)) result = 'EXISTS';
        else {
          if (command === 'append' || command === 'prepend') {
            old.data = command === 'append' ? Buffer.concat([old.data, data]) : Buffer.concat([data, old.data]);
            old.cas = token();
          } else items.set(key, { data, flags: Number(flags), expires: expiry(exptime), cas: token() });
          result = 'STORED';
        }
        if (!noreply) line(socket, result);
        continue;
      }
      const end = buffer.indexOf('\r\n');
      if (end < 0) break;
      const header = buffer.subarray(0, end).toString('ascii').replace(/^ +| +$/g, '');
      buffer = buffer.subarray(end + 2);
      const parts = header ? header.split(/ +/) : [];
      const command = parts[0];
      if (storage.has(command)) {
        pending = { command, key: parts[1], flags: parts[2], exptime: parts[3], bytes: Number(parts[4]), cas: parts[5], noreply: parts[command === 'cas' ? 6 : 5] === 'noreply' };
      } else if (command === 'get' || command === 'gets') {
        for (const key of parts.slice(1)) {
          const item = lookup(key);
          if (!item) continue;
          line(socket, `VALUE ${key} ${item.flags} ${item.data.length}${command === 'gets' ? ' ' + item.cas : ''}`);
          socket.write(item.data);
          socket.write('\r\n');
        }
        line(socket, 'END');
      } else if (command === 'delete') {
        const found = lookup(parts[1]);
        if (found) items.delete(parts[1]);
        if (parts[2] !== 'noreply') line(socket, found ? 'DELETED' : 'NOT_FOUND');
      } else if (command === 'incr' || command === 'decr') {
        const item = lookup(parts[1]);
        let result;
        if (!item) result = 'NOT_FOUND';
        else {
          const value = item.data.toString('latin1');
          if (!/^[0-9]+$/.test(value)) result = 'CLIENT_ERROR cannot increment or decrement non-numeric value';
          else {
            const old = BigInt(value), delta = BigInt(parts[2]);
            const next = command === 'incr' ? BigInt.asUintN(64, old + delta) : old > delta ? old - delta : 0n;
            result = next.toString();
            item.data = Buffer.from(result);
            item.cas = token();
          }
        }
        if (parts[3] !== 'noreply') line(socket, result);
      } else if (command === 'flush_all') {
        items.clear();
        if (parts[1] !== 'noreply') line(socket, 'OK');
      } else if (command === 'quit') {
        closed = true;
        socket.end();
      } else line(socket, 'ERROR');
    }
  });
}).listen(port, host);
