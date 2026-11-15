import net from 'node:net';

const args = process.argv.slice(2);
let host = '127.0.0.1', port = 11211;
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--host') host = args[++i];
  else if (args[i] === '--port') port = Number(args[++i]);
}
const items = new Map();
let sequence = 0n;
const nextToken = () => (++sequence).toString();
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
const line = s => Buffer.from(s + '\r\n', 'ascii');
const storage = new Set(['set', 'add', 'replace', 'append', 'prepend', 'cas']);
const server = net.createServer(socket => {
  let buffer = Buffer.alloc(0);
  let pending = null;
  let closed = false;
  function reply(s, suppress = false) { if (!suppress && !closed) socket.write(line(s)); }
  function store(p, data) {
    const old = lookup(p.key);
    let result;
    if (p.cmd === 'add' && old || p.cmd === 'replace' && !old || (p.cmd === 'append' || p.cmd === 'prepend') && !old) result = 'NOT_STORED';
    else if (p.cmd === 'cas' && !old) result = 'NOT_FOUND';
    else if (p.cmd === 'cas' && BigInt(p.cas) !== BigInt(old.token)) result = 'EXISTS';
    else {
      let item;
      if (p.cmd === 'append' || p.cmd === 'prepend') {
        item = { ...old, data: p.cmd === 'append' ? Buffer.concat([old.data, data]) : Buffer.concat([data, old.data]), token: nextToken() };
      } else item = { data: Buffer.from(data), flags: String(Number(p.flags)), expires: expiry(p.exptime), token: nextToken() };
      items.set(p.key, item);
      result = 'STORED';
    }
    reply(result, p.noreply);
  }
  function process() {
    while (!closed) {
      if (pending) {
        if (buffer.length < pending.bytes + 2) return;
        const data = buffer.subarray(0, pending.bytes);
        buffer = buffer.subarray(pending.bytes + 2);
        const p = pending; pending = null;
        store(p, data);
        continue;
      }
      const end = buffer.indexOf('\r\n');
      if (end < 0) return;
      const header = buffer.subarray(0, end).toString('ascii');
      buffer = buffer.subarray(end + 2);
      const fields = header.split(/ +/).filter(Boolean);
      const cmd = fields[0];
      if (storage.has(cmd)) {
        pending = { cmd, key: fields[1], flags: fields[2], exptime: fields[3], bytes: Number(fields[4]), cas: fields[5], noreply: fields[cmd === 'cas' ? 6 : 5] === 'noreply' };
      } else if (cmd === 'get' || cmd === 'gets') {
        const out = [];
        for (const key of fields.slice(1)) {
          const item = lookup(key);
          if (item) out.push(line(`VALUE ${key} ${item.flags} ${item.data.length}${cmd === 'gets' ? ' ' + item.token : ''}`), item.data, line(''));
        }
        out.push(line('END'));
        socket.write(Buffer.concat(out));
      } else if (cmd === 'delete') {
        const item = lookup(fields[1]);
        if (item) items.delete(fields[1]);
        reply(item ? 'DELETED' : 'NOT_FOUND', fields[2] === 'noreply');
      } else if (cmd === 'incr' || cmd === 'decr') {
        const item = lookup(fields[1]);
        let result;
        if (!item) result = 'NOT_FOUND';
        else {
          const value = item.data.toString('latin1');
          if (!/^\d+$/.test(value)) result = 'CLIENT_ERROR cannot increment or decrement non-numeric value';
          else {
            const n = BigInt(value), delta = BigInt(fields[2]);
            const v = cmd === 'incr' ? BigInt.asUintN(64, n + delta) : n > delta ? n - delta : 0n;
            result = v.toString();
            item.data = Buffer.from(result);
            item.token = nextToken();
          }
        }
        reply(result, fields[3] === 'noreply');
      } else if (cmd === 'flush_all') {
        items.clear();
        reply('OK', fields[1] === 'noreply' || fields[2] === 'noreply');
      } else if (cmd === 'quit') {
        closed = true;
        socket.end();
      } else reply('ERROR');
    }
  }
  socket.on('data', chunk => { buffer = buffer.length ? Buffer.concat([buffer, chunk]) : chunk; process(); });
  socket.on('error', () => {});
});
server.listen(port, host);
