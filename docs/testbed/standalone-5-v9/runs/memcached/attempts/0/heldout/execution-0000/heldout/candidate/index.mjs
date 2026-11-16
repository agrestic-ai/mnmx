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
  if (item && item.expiry && item.expiry <= now()) { items.delete(key); return undefined; }
  return item;
}
function expiry(value) {
  const seconds = Number(value);
  return seconds === 0 ? 0 : seconds <= 2592000 ? now() + seconds : seconds;
}
const line = (socket, text) => socket.write(text + '\r\n');
const storage = new Set(['set', 'add', 'replace', 'append', 'prepend', 'cas']);
net.createServer(socket => {
  let buffer = Buffer.alloc(0), pending = null, closed = false;
  socket.on('error', () => {});
  socket.on('data', chunk => {
    if (closed) return;
    buffer = buffer.length ? Buffer.concat([buffer, chunk]) : chunk;
    while (!closed) {
      if (pending) {
        if (buffer.length < pending.bytes + 2) break;
        const data = Buffer.from(buffer.subarray(0, pending.bytes));
        buffer = buffer.subarray(pending.bytes + 2);
        const {verb, key, flags, exptime, cas, noreply} = pending;
        pending = null;
        const old = lookup(key);
        let result = 'STORED';
        if (verb === 'add' && old || (verb === 'replace' || verb === 'append' || verb === 'prepend') && !old) result = 'NOT_STORED';
        else if (verb === 'cas' && !old) result = 'NOT_FOUND';
        else if (verb === 'cas' && old.cas !== cas) result = 'EXISTS';
        else if (verb === 'append' || verb === 'prepend') {
          old.data = verb === 'append' ? Buffer.concat([old.data, data]) : Buffer.concat([data, old.data]);
          old.cas = token();
        } else items.set(key, {data, flags, expiry: expiry(exptime), cas: token()});
        if (!noreply) line(socket, result);
        continue;
      }
      const end = buffer.indexOf('\r\n');
      if (end < 0) break;
      const header = buffer.subarray(0, end).toString('ascii').replace(/^ +| +$/g, '');
      buffer = buffer.subarray(end + 2);
      const parts = header ? header.split(/ +/) : [];
      const verb = parts[0];
      if (storage.has(verb)) {
        const isCas = verb === 'cas';
        pending = {verb, key: parts[1], flags: Number(parts[2]), exptime: parts[3], bytes: Number(parts[4]), cas: isCas ? BigInt(parts[5]) : null, noreply: parts[isCas ? 6 : 5] === 'noreply'};
      } else if (verb === 'get' || verb === 'gets') {
        for (const key of parts.slice(1)) {
          const item = lookup(key);
          if (!item) continue;
          line(socket, `VALUE ${key} ${item.flags} ${item.data.length}${verb === 'gets' ? ' ' + item.cas : ''}`);
          socket.write(item.data); socket.write('\r\n');
        }
        line(socket, 'END');
      } else if (verb === 'delete') {
        const found = !!lookup(parts[1]);
        if (found) items.delete(parts[1]);
        if (parts[2] !== 'noreply') line(socket, found ? 'DELETED' : 'NOT_FOUND');
      } else if (verb === 'incr' || verb === 'decr') {
        const item = lookup(parts[1]);
        let result;
        if (!item) result = 'NOT_FOUND';
        else if (!/^[0-9]+$/.test(item.data.toString('latin1'))) result = 'CLIENT_ERROR cannot increment or decrement non-numeric value';
        else {
          const value = BigInt(item.data.toString('ascii')), delta = BigInt(parts[2]);
          const n = verb === 'incr' ? BigInt.asUintN(64, value + delta) : value > delta ? value - delta : 0n;
          result = n.toString(); item.data = Buffer.from(result); item.cas = token();
        }
        if (parts[3] !== 'noreply') line(socket, result);
      } else if (verb === 'flush_all') {
        items.clear();
        if (parts[1] !== 'noreply') line(socket, 'OK');
      } else if (verb === 'quit') {
        closed = true; socket.end();
      } else line(socket, 'ERROR');
    }
  });
}).listen(port, host);
