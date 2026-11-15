import net from 'node:net';

const args = process.argv.slice(2);
let host = '127.0.0.1', port = 11211;
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--host') host = args[++i];
  else if (args[i] === '--port') port = Number(args[++i]);
}
const items = new Map();
let serial = 0n;
const token = () => (++serial).toString();
const now = () => Math.floor(Date.now() / 1000);
function lookup(key) {
  const item = items.get(key);
  if (item && item.expires && item.expires <= now()) {
    items.delete(key);
    return undefined;
  }
  return item;
}
function expiry(value) {
  const n = Number(value);
  return n === 0 ? 0 : n <= 2592000 ? now() + n : n;
}
const line = s => Buffer.from(s + '\r\n');
const server = net.createServer(socket => {
  let buffer = Buffer.alloc(0), pending = null, closed = false;
  const send = (s, quiet = false) => { if (!quiet && !closed) socket.write(line(s)); };
  function storage(p, data) {
    const old = lookup(p.key);
    let result;
    if (p.cmd === 'add' && old || p.cmd === 'replace' && !old || (p.cmd === 'append' || p.cmd === 'prepend') && !old) result = 'NOT_STORED';
    else if (p.cmd === 'cas' && !old) result = 'NOT_FOUND';
    else if (p.cmd === 'cas' && BigInt(old.cas) !== BigInt(p.cas)) result = 'EXISTS';
    else {
      let item;
      if (p.cmd === 'append' || p.cmd === 'prepend') {
        item = { ...old, data: p.cmd === 'append' ? Buffer.concat([old.data, data]) : Buffer.concat([data, old.data]), cas: token() };
      } else item = { data: Buffer.from(data), flags: p.flags, expires: expiry(p.exptime), cas: token() };
      items.set(p.key, item);
      result = 'STORED';
    }
    send(result, p.quiet);
  }
  function command(raw) {
    const parts = raw.toString('ascii').split(/ +/);
    const cmd = parts[0];
    if (['set', 'add', 'replace', 'append', 'prepend', 'cas'].includes(cmd)) {
      const cas = cmd === 'cas';
      pending = {cmd, key: parts[1], flags: Number(parts[2]).toString(), exptime: parts[3], length: Number(parts[4]), cas: cas ? parts[5] : undefined, quiet: parts[cas ? 6 : 5] === 'noreply'};
    } else if (cmd === 'get' || cmd === 'gets') {
      const result = [];
      for (const key of parts.slice(1)) {
        const item = lookup(key);
        if (item) result.push(line(`VALUE ${key} ${item.flags} ${item.data.length}${cmd === 'gets' ? ' ' + item.cas : ''}`), item.data, line(''));
      }
      result.push(line('END'));
      socket.write(Buffer.concat(result));
    } else if (cmd === 'delete') {
      const found = lookup(parts[1]);
      if (found) items.delete(parts[1]);
      send(found ? 'DELETED' : 'NOT_FOUND', parts[2] === 'noreply');
    } else if (cmd === 'incr' || cmd === 'decr') {
      const item = lookup(parts[1]);
      let response;
      if (!item) response = 'NOT_FOUND';
      else {
        const value = item.data.toString('latin1');
        if (!/^[0-9]+$/.test(value)) response = 'CLIENT_ERROR cannot increment or decrement non-numeric value';
        else {
          const n = BigInt(value), delta = BigInt(parts[2]);
          const next = cmd === 'incr' ? BigInt.asUintN(64, n + delta) : n > delta ? n - delta : 0n;
          response = next.toString();
          item.data = Buffer.from(response);
          item.cas = token();
        }
      }
      send(response, parts[3] === 'noreply');
    } else if (cmd === 'flush_all') {
      items.clear();
      send('OK', parts.includes('noreply'));
    } else if (cmd === 'quit') {
      closed = true;
      socket.end();
    } else send('ERROR');
  }
  socket.on('data', chunk => {
    if (closed) return;
    buffer = Buffer.concat([buffer, chunk]);
    while (!closed) {
      if (pending) {
        if (buffer.length < pending.length + 2) break;
        const p = pending;
        const data = buffer.subarray(0, p.length);
        buffer = buffer.subarray(p.length + 2);
        pending = null;
        storage(p, data);
      } else {
        const end = buffer.indexOf('\r\n');
        if (end < 0) break;
        const raw = buffer.subarray(0, end);
        buffer = buffer.subarray(end + 2);
        command(raw);
      }
    }
  });
  socket.on('error', () => {});
});
server.listen(port, host);
