import net from 'node:net';

const args = process.argv.slice(2);
let host = '127.0.0.1', port = 11211;
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--host') host = args[++i];
  else if (args[i] === '--port') port = Number(args[++i]);
}
const cache = new Map();
let nextCas = 1n;
const token = () => String(nextCas++);
function lookup(key) {
  const item = cache.get(key);
  if (item && item.expiry && item.expiry <= Math.floor(Date.now() / 1000)) {
    cache.delete(key);
    return undefined;
  }
  return item;
}
function expiry(value) {
  const seconds = Number(value);
  return seconds === 0 ? 0 : seconds <= 2592000 ? Math.floor(Date.now() / 1000) + seconds : seconds;
}
const crlf = Buffer.from('\r\n');
net.createServer(socket => {
  let buffer = Buffer.alloc(0), pending = null, closed = false;
  socket.on('error', () => {});
  function reply(s, quiet = false) { if (!quiet && !closed) socket.write(s + '\r\n'); }
  function store(p, data) {
    const old = lookup(p.key);
    let result;
    if (p.cmd === 'add' && old || p.cmd === 'replace' && !old || (p.cmd === 'append' || p.cmd === 'prepend') && !old) result = 'NOT_STORED';
    else if (p.cmd === 'cas' && !old) result = 'NOT_FOUND';
    else if (p.cmd === 'cas' && BigInt(p.cas) !== BigInt(old.cas)) result = 'EXISTS';
    else {
      if (p.cmd === 'append' || p.cmd === 'prepend') {
        cache.set(p.key, { data: p.cmd === 'append' ? Buffer.concat([old.data, data]) : Buffer.concat([data, old.data]), flags: old.flags, expiry: old.expiry, cas: token() });
      } else cache.set(p.key, { data: Buffer.from(data), flags: p.flags, expiry: expiry(p.exptime), cas: token() });
      result = 'STORED';
    }
    reply(result, p.quiet);
  }
  function command(line) {
    const parts = line.toString('ascii').split(' ');
    const cmd = parts[0];
    if (['set', 'add', 'replace', 'append', 'prepend', 'cas'].includes(cmd)) {
      pending = { cmd, key: parts[1], flags: String(Number(parts[2])), exptime: parts[3], bytes: Number(parts[4]), cas: parts[5], quiet: parts[cmd === 'cas' ? 6 : 5] === 'noreply' };
    } else if (cmd === 'get' || cmd === 'gets') {
      for (const key of parts.slice(1)) {
        const item = lookup(key);
        if (item) {
          socket.write(`VALUE ${key} ${item.flags} ${item.data.length}${cmd === 'gets' ? ' ' + item.cas : ''}\r\n`);
          socket.write(item.data);
          socket.write(crlf);
        }
      }
      reply('END');
    } else if (cmd === 'delete') {
      const old = lookup(parts[1]);
      if (old) cache.delete(parts[1]);
      reply(old ? 'DELETED' : 'NOT_FOUND', parts[2] === 'noreply');
    } else if (cmd === 'incr' || cmd === 'decr') {
      const item = lookup(parts[1]);
      const quiet = parts[3] === 'noreply';
      if (!item) reply('NOT_FOUND', quiet);
      else {
        const value = item.data.toString('latin1');
        if (!/^\d+$/.test(value)) reply('CLIENT_ERROR cannot increment or decrement non-numeric value', quiet);
        else {
          const n = BigInt(value), delta = BigInt(parts[2]);
          const result = cmd === 'incr' ? BigInt.asUintN(64, n + delta) : n > delta ? n - delta : 0n;
          item.data = Buffer.from(String(result));
          item.cas = token();
          reply(String(result), quiet);
        }
      }
    } else if (cmd === 'flush_all') {
      cache.clear();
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
        const p = pending;
        pending = null;
        const data = buffer.subarray(0, p.bytes);
        buffer = buffer.subarray(p.bytes + 2);
        store(p, data);
      } else {
        const end = buffer.indexOf(crlf);
        if (end < 0) break;
        const line = buffer.subarray(0, end);
        buffer = buffer.subarray(end + 2);
        command(line);
      }
    }
  });
}).listen(port, host);
