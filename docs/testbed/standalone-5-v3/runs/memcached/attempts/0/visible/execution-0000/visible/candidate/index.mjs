import net from 'node:net';

const args = process.argv.slice(2);
let host = '127.0.0.1', port = 11211;
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--host') host = args[++i];
  else if (args[i] === '--port') port = Number(args[++i]);
}
const items = new Map();
let nextCas = 1n;
const mod = 1n << 64n;
function current(key) {
  const item = items.get(key);
  if (item && item.expires !== 0 && item.expires <= Math.floor(Date.now() / 1000)) {
    items.delete(key);
    return undefined;
  }
  return item;
}
function expiry(s) {
  const n = Number(s);
  return n === 0 ? 0 : n <= 2592000 ? Math.floor(Date.now() / 1000) + n : n;
}
function token() { return nextCas++; }

net.createServer(socket => {
  let buffer = Buffer.alloc(0), pending = null, closed = false;
  const send = (s, quiet = false) => { if (!quiet && !closed) socket.write(s); };
  function store(p, value) {
    const old = current(p.key);
    let result;
    if (p.verb === 'add' && old || p.verb === 'replace' && !old || (p.verb === 'append' || p.verb === 'prepend') && !old) result = 'NOT_STORED';
    else if (p.verb === 'cas' && !old) result = 'NOT_FOUND';
    else if (p.verb === 'cas' && old.cas !== p.cas) result = 'EXISTS';
    else {
      if (p.verb === 'append' || p.verb === 'prepend') {
        value = p.verb === 'append' ? Buffer.concat([old.value, value]) : Buffer.concat([value, old.value]);
        items.set(p.key, {value, flags: old.flags, expires: old.expires, cas: token()});
      } else items.set(p.key, {value, flags: p.flags, expires: expiry(p.expiry), cas: token()});
      result = 'STORED';
    }
    send(result + '\r\n', p.quiet);
  }
  function processBuffer() {
    while (!closed) {
      if (pending) {
        if (buffer.length < pending.bytes + 2) return;
        const value = Buffer.from(buffer.subarray(0, pending.bytes));
        buffer = buffer.subarray(pending.bytes + 2);
        const p = pending; pending = null; store(p, value);
        continue;
      }
      const end = buffer.indexOf('\r\n');
      if (end < 0) return;
      const line = buffer.subarray(0, end).toString('ascii');
      buffer = buffer.subarray(end + 2);
      const parts = line.split(/ +/).filter(Boolean);
      const verb = parts[0];
      if (['set','add','replace','append','prepend','cas'].includes(verb)) {
        const casCommand = verb === 'cas';
        pending = {verb, key: parts[1], flags: Number(parts[2]), expiry: parts[3], bytes: Number(parts[4]), cas: casCommand ? BigInt(parts[5]) : undefined, quiet: parts[casCommand ? 6 : 5] === 'noreply'};
      } else if (verb === 'get' || verb === 'gets') {
        for (const key of parts.slice(1)) {
          const item = current(key);
          if (item) {
            send(`VALUE ${key} ${item.flags} ${item.value.length}${verb === 'gets' ? ' ' + item.cas : ''}\r\n`);
            send(item.value); send('\r\n');
          }
        }
        send('END\r\n');
      } else if (verb === 'delete') {
        const old = current(parts[1]);
        if (old) items.delete(parts[1]);
        send(old ? 'DELETED\r\n' : 'NOT_FOUND\r\n', parts[2] === 'noreply');
      } else if (verb === 'incr' || verb === 'decr') {
        const item = current(parts[1]);
        const quiet = parts[3] === 'noreply';
        if (!item) send('NOT_FOUND\r\n', quiet);
        else {
          const value = item.value.toString('latin1');
          if (!/^\d+$/.test(value)) send('CLIENT_ERROR cannot increment or decrement non-numeric value\r\n', quiet);
          else {
            const n = BigInt(value), delta = BigInt(parts[2]);
            const result = verb === 'incr' ? (n + delta) % mod : n < delta ? 0n : n - delta;
            item.value = Buffer.from(result.toString()); item.cas = token();
            send(result.toString() + '\r\n', quiet);
          }
        }
      } else if (verb === 'flush_all') {
        items.clear(); send('OK\r\n', parts[1] === 'noreply');
      } else if (verb === 'quit') {
        closed = true; socket.end();
      } else send('ERROR\r\n');
    }
  }
  socket.on('data', data => { buffer = Buffer.concat([buffer, data]); processBuffer(); });
  socket.on('error', () => {});
}).listen(port, host);
