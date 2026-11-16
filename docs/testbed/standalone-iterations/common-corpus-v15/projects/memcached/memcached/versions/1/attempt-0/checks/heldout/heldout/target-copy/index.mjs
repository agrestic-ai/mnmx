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
  if (item && item.expiry !== 0 && item.expiry <= now()) {
    items.delete(key);
    return undefined;
  }
  return item;
}
function expiry(value) {
  const seconds = Number(value);
  return seconds === 0 ? 0 : seconds <= 2592000 ? now() + seconds : seconds;
}
const line = s => Buffer.from(s + '\r\n', 'ascii');
const server = net.createServer(socket => {
  let buffer = Buffer.alloc(0), pending = null, closed = false;
  function send(message, noreply = false) {
    if (!noreply) socket.write(typeof message === 'string' ? line(message) : message);
  }
  function store(p, data) {
    const old = lookup(p.key);
    let result;
    if (p.cmd === 'add' && old || p.cmd === 'replace' && !old || (p.cmd === 'append' || p.cmd === 'prepend') && !old) result = 'NOT_STORED';
    else if (p.cmd === 'cas' && !old) result = 'NOT_FOUND';
    else if (p.cmd === 'cas' && old.cas !== p.cas) result = 'EXISTS';
    else {
      let item;
      if (p.cmd === 'append' || p.cmd === 'prepend') {
        item = { ...old, value: p.cmd === 'append' ? Buffer.concat([old.value, data]) : Buffer.concat([data, old.value]), cas: token() };
      } else item = { value: data, flags: p.flags, expiry: expiry(p.exptime), cas: token() };
      items.set(p.key, item);
      result = 'STORED';
    }
    send(result, p.noreply);
  }
  function command(raw) {
    const parts = raw.toString('ascii').split(/ +/).filter(Boolean);
    const cmd = parts[0];
    if (['set', 'add', 'replace', 'append', 'prepend', 'cas'].includes(cmd)) {
      const size = Number(parts[4]);
      if (!Number.isSafeInteger(size) || size < 0 || parts.length < (cmd === 'cas' ? 6 : 5)) { send('CLIENT_ERROR bad command line format'); return; }
      try {
        pending = { cmd, key: parts[1], flags: Number(parts[2]), exptime: parts[3], size, cas: cmd === 'cas' ? BigInt(parts[5]) : null, noreply: parts[cmd === 'cas' ? 6 : 5] === 'noreply' };
      } catch { send('CLIENT_ERROR bad command line format'); }
    } else if (cmd === 'get' || cmd === 'gets') {
      const out = [];
      for (const key of parts.slice(1)) {
        const item = lookup(key);
        if (item) out.push(line(`VALUE ${key} ${item.flags} ${item.value.length}${cmd === 'gets' ? ' ' + item.cas : ''}`), item.value, line(''));
      }
      out.push(line('END'));
      socket.write(Buffer.concat(out));
    } else if (cmd === 'delete') {
      const item = lookup(parts[1]);
      if (item) items.delete(parts[1]);
      send(item ? 'DELETED' : 'NOT_FOUND', parts[2] === 'noreply');
    } else if (cmd === 'incr' || cmd === 'decr') {
      const item = lookup(parts[1]);
      const noreply = parts[3] === 'noreply';
      if (!item) send('NOT_FOUND', noreply);
      else if (!/^[0-9]+$/.test(item.value.toString('latin1'))) send('CLIENT_ERROR cannot increment or decrement non-numeric value', noreply);
      else {
        const current = BigInt(item.value.toString('ascii')), delta = BigInt(parts[2]);
        const value = cmd === 'incr' ? BigInt.asUintN(64, current + delta) : current > delta ? current - delta : 0n;
        item.value = Buffer.from(value.toString());
        item.cas = token();
        send(value.toString(), noreply);
      }
    } else if (cmd === 'flush_all') {
      items.clear();
      send('OK', parts[1] === 'noreply');
    } else if (cmd === 'quit') {
      closed = true;
      socket.end();
    } else send('ERROR');
  }
  socket.on('data', chunk => {
    if (closed) return;
    buffer = buffer.length ? Buffer.concat([buffer, chunk]) : chunk;
    while (!closed) {
      if (pending) {
        if (buffer.length < pending.size + 2) break;
        const p = pending;
        const data = Buffer.from(buffer.subarray(0, p.size));
        const valid = buffer[p.size] === 13 && buffer[p.size + 1] === 10;
        buffer = buffer.subarray(p.size + 2);
        pending = null;
        if (valid) store(p, data); else send('CLIENT_ERROR bad data chunk');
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
