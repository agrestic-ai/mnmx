import net from 'node:net';

const args = process.argv.slice(2);
let host = '127.0.0.1', port = 11211;
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--host') host = args[++i];
  else if (args[i] === '--port') port = Number(args[++i]);
}
const items = new Map();
let nextToken = 1n;
const token = () => nextToken++;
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
const line = s => Buffer.from(s + '\r\n', 'ascii');
const server = net.createServer(socket => {
  let buffer = Buffer.alloc(0), pending = null, closed = false;
  const reply = (s, quiet = false) => { if (!quiet && !closed) socket.write(line(s)); };
  function store(p, data) {
    const old = lookup(p.key);
    if (p.cmd === 'add' && old || p.cmd === 'replace' && !old || (p.cmd === 'append' || p.cmd === 'prepend') && !old) return reply('NOT_STORED', p.quiet);
    if (p.cmd === 'cas') {
      if (!old) return reply('NOT_FOUND', p.quiet);
      if (old.token !== p.cas) return reply('EXISTS', p.quiet);
    }
    let item;
    if (p.cmd === 'append' || p.cmd === 'prepend') {
      item = { ...old, data: p.cmd === 'append' ? Buffer.concat([old.data, data]) : Buffer.concat([data, old.data]), token: token() };
    } else {
      item = { data: Buffer.from(data), flags: p.flags, expires: expiry(p.exptime), token: token() };
    }
    items.set(p.key, item);
    reply('STORED', p.quiet);
  }
  function processHeader(header) {
    const parts = header.toString('ascii').split(' ').filter(Boolean);
    const cmd = parts[0];
    if (['set', 'add', 'replace', 'append', 'prepend', 'cas'].includes(cmd)) {
      pending = { cmd, key: parts[1], flags: Number(parts[2]), exptime: parts[3], bytes: Number(parts[4]), cas: cmd === 'cas' ? BigInt(parts[5]) : null, quiet: parts[cmd === 'cas' ? 6 : 5] === 'noreply' };
    } else if (cmd === 'get' || cmd === 'gets') {
      const output = [];
      for (const key of parts.slice(1)) {
        const item = lookup(key);
        if (!item) continue;
        output.push(line(`VALUE ${key} ${item.flags} ${item.data.length}${cmd === 'gets' ? ' ' + item.token : ''}`), item.data, line(''));
      }
      output.push(line('END'));
      socket.write(Buffer.concat(output));
    } else if (cmd === 'delete') {
      const found = lookup(parts[1]);
      if (found) items.delete(parts[1]);
      reply(found ? 'DELETED' : 'NOT_FOUND', parts[2] === 'noreply');
    } else if (cmd === 'incr' || cmd === 'decr') {
      const item = lookup(parts[1]), quiet = parts[3] === 'noreply';
      if (!item) return reply('NOT_FOUND', quiet);
      const value = item.data.toString('ascii');
      if (!/^[0-9]+$/.test(value) || item.data.some(b => b > 127)) return reply('CLIENT_ERROR cannot increment or decrement non-numeric value', quiet);
      const current = BigInt(value), delta = BigInt(parts[2]);
      const result = cmd === 'incr' ? BigInt.asUintN(64, current + delta) : current > delta ? current - delta : 0n;
      item.data = Buffer.from(result.toString());
      item.token = token();
      reply(result.toString(), quiet);
    } else if (cmd === 'flush_all') {
      items.clear();
      reply('OK', parts[1] === 'noreply');
    } else if (cmd === 'quit') {
      closed = true;
      socket.end();
    } else reply('ERROR');
  }
  socket.on('data', chunk => {
    buffer = Buffer.concat([buffer, chunk]);
    while (!closed) {
      if (pending) {
        if (buffer.length < pending.bytes + 2) break;
        const data = buffer.subarray(0, pending.bytes);
        buffer = buffer.subarray(pending.bytes + 2);
        const p = pending;
        pending = null;
        store(p, data);
      } else {
        const end = buffer.indexOf('\r\n');
        if (end < 0) break;
        const header = buffer.subarray(0, end);
        buffer = buffer.subarray(end + 2);
        processHeader(header);
      }
    }
  });
  socket.on('error', () => {});
});
server.listen(port, host);
