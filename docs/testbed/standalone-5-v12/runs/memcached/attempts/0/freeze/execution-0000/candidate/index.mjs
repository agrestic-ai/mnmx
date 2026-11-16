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
  const n = Number(value);
  return n === 0 ? 0 : n <= 2592000 ? now() + n : n;
}
const line = s => Buffer.from(s + '\r\n');
const storage = new Set(['set', 'add', 'replace', 'append', 'prepend', 'cas']);
const server = net.createServer(socket => {
  let buffer = Buffer.alloc(0), pending = null, closed = false;
  const send = (s, no) => { if (!no && !closed) socket.write(line(s)); };
  function store(p, data) {
    const old = lookup(p.key);
    let result;
    if (p.cmd === 'add' && old || p.cmd === 'replace' && !old || (p.cmd === 'append' || p.cmd === 'prepend') && !old) result = 'NOT_STORED';
    else if (p.cmd === 'cas' && !old) result = 'NOT_FOUND';
    else if (p.cmd === 'cas' && old.cas !== p.cas) result = 'EXISTS';
    else {
      if (p.cmd === 'append' || p.cmd === 'prepend') {
        old.data = p.cmd === 'append' ? Buffer.concat([old.data, data]) : Buffer.concat([data, old.data]);
        old.cas = token();
      } else items.set(p.key, {data: Buffer.from(data), flags: p.flags, expiry: expiry(p.exptime), cas: token()});
      result = 'STORED';
    }
    send(result, p.no);
  }
  function process() {
    while (!closed) {
      if (pending) {
        if (buffer.length < pending.bytes + 2) return;
        const data = buffer.subarray(0, pending.bytes);
        buffer = buffer.subarray(pending.bytes + 2);
        const p = pending; pending = null; store(p, data); continue;
      }
      const end = buffer.indexOf('\r\n');
      if (end < 0) return;
      const header = buffer.subarray(0, end).toString('ascii').replace(/^ +| +$/g, '');
      buffer = buffer.subarray(end + 2);
      const parts = header.split(/ +/), cmd = parts[0];
      if (storage.has(cmd)) {
        pending = {cmd, key: parts[1], flags: Number(parts[2]), exptime: parts[3], bytes: Number(parts[4]), cas: cmd === 'cas' ? BigInt(parts[5]) : 0n, no: parts[cmd === 'cas' ? 6 : 5] === 'noreply'};
      } else if (cmd === 'get' || cmd === 'gets') {
        const out = [];
        for (const key of parts.slice(1)) {
          const item = lookup(key);
          if (item) out.push(line(`VALUE ${key} ${item.flags} ${item.data.length}${cmd === 'gets' ? ' ' + item.cas : ''}`), item.data, line(''));
        }
        out.push(line('END')); socket.write(Buffer.concat(out));
      } else if (cmd === 'delete') {
        const item = lookup(parts[1]);
        if (item) items.delete(parts[1]);
        send(item ? 'DELETED' : 'NOT_FOUND', parts[2] === 'noreply');
      } else if (cmd === 'incr' || cmd === 'decr') {
        const item = lookup(parts[1]), no = parts[3] === 'noreply';
        if (!item) send('NOT_FOUND', no);
        else {
          const value = item.data.toString('latin1');
          if (!/^\d+$/.test(value)) send('CLIENT_ERROR cannot increment or decrement non-numeric value', no);
          else {
            const x = BigInt(value), delta = BigInt(parts[2]);
            const result = cmd === 'incr' ? BigInt.asUintN(64, x + delta) : x > delta ? x - delta : 0n;
            item.data = Buffer.from(result.toString()); item.cas = token(); send(result.toString(), no);
          }
        }
      } else if (cmd === 'flush_all') { items.clear(); send('OK', parts[1] === 'noreply'); }
      else if (cmd === 'quit') { closed = true; socket.end(); }
      else send('ERROR', false);
    }
  }
  socket.on('data', chunk => { buffer = Buffer.concat([buffer, chunk]); process(); });
  socket.on('error', () => {});
});
server.listen(port, host);
