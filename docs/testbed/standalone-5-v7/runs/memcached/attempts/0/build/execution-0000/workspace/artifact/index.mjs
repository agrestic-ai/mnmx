import net from 'node:net';

const args = process.argv.slice(2);
let host = '127.0.0.1', port = 11211;
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--host') host = args[++i];
  else if (args[i] === '--port') port = Number(args[++i]);
}
const items = new Map();
let nextCas = 1n;
const modulus = 1n << 64n;
function current(key) {
  const item = items.get(key);
  if (item && item.expiry && item.expiry <= Math.floor(Date.now() / 1000)) {
    items.delete(key);
    return undefined;
  }
  return item;
}
function expiryTime(value) {
  const n = Number(value);
  return n === 0 ? 0 : n <= 2592000 ? Math.floor(Date.now() / 1000) + n : n;
}
function token() { return nextCas++; }
const server = net.createServer(socket => {
  let buffer = Buffer.alloc(0), pending = null, closed = false;
  const reply = (s, quiet = false) => { if (!quiet && !closed) socket.write(s); };
  function storage(p, data) {
    const old = current(p.key);
    let result;
    if (p.verb === 'add' && old || p.verb === 'replace' && !old || (p.verb === 'append' || p.verb === 'prepend') && !old) result = 'NOT_STORED';
    else if (p.verb === 'cas' && !old) result = 'NOT_FOUND';
    else if (p.verb === 'cas' && BigInt(p.cas) !== old.cas) result = 'EXISTS';
    else {
      if (p.verb === 'append' || p.verb === 'prepend') {
        old.data = p.verb === 'append' ? Buffer.concat([old.data, data]) : Buffer.concat([data, old.data]);
        old.cas = token();
      } else items.set(p.key, {data: Buffer.from(data), flags: Number(p.flags), expiry: expiryTime(p.exptime), cas: token()});
      result = 'STORED';
    }
    reply(result + '\r\n', p.quiet);
  }
  function processBuffer() {
    while (!closed) {
      if (pending) {
        if (buffer.length < pending.bytes + 2) return;
        const data = buffer.subarray(0, pending.bytes);
        buffer = buffer.subarray(pending.bytes + 2);
        const p = pending; pending = null; storage(p, data);
        continue;
      }
      const end = buffer.indexOf('\r\n');
      if (end < 0) return;
      const line = buffer.subarray(0, end).toString('ascii');
      buffer = buffer.subarray(end + 2);
      const parts = line.split(' ').filter(Boolean);
      const verb = parts[0];
      if (['set', 'add', 'replace', 'append', 'prepend', 'cas'].includes(verb)) {
        pending = {verb, key: parts[1], flags: parts[2], exptime: parts[3], bytes: Number(parts[4]), cas: parts[5], quiet: parts[verb === 'cas' ? 6 : 5] === 'noreply'};
      } else if (verb === 'get' || verb === 'gets') {
        const output = [];
        for (const key of parts.slice(1)) {
          const item = current(key);
          if (item) {
            output.push(Buffer.from(`VALUE ${key} ${item.flags} ${item.data.length}${verb === 'gets' ? ' ' + item.cas : ''}\r\n`), item.data, Buffer.from('\r\n'));
          }
        }
        output.push(Buffer.from('END\r\n'));
        reply(Buffer.concat(output));
      } else if (verb === 'delete') {
        const found = current(parts[1]);
        if (found) items.delete(parts[1]);
        reply(found ? 'DELETED\r\n' : 'NOT_FOUND\r\n', parts[2] === 'noreply');
      } else if (verb === 'incr' || verb === 'decr') {
        const item = current(parts[1]), quiet = parts[3] === 'noreply';
        if (!item) reply('NOT_FOUND\r\n', quiet);
        else {
          const value = item.data.toString('latin1');
          if (!/^\d+$/.test(value)) reply('CLIENT_ERROR cannot increment or decrement non-numeric value\r\n', quiet);
          else {
            const n = BigInt(value), delta = BigInt(parts[2]);
            const result = verb === 'incr' ? (n + delta) % modulus : n > delta ? n - delta : 0n;
            item.data = Buffer.from(result.toString()); item.cas = token();
            reply(result.toString() + '\r\n', quiet);
          }
        }
      } else if (verb === 'flush_all') {
        items.clear(); reply('OK\r\n', parts[1] === 'noreply');
      } else if (verb === 'quit') {
        closed = true; socket.end();
      } else reply('ERROR\r\n');
    }
  }
  socket.on('data', chunk => { buffer = Buffer.concat([buffer, chunk]); processBuffer(); });
  socket.on('error', () => {});
});
server.listen(port, host);
