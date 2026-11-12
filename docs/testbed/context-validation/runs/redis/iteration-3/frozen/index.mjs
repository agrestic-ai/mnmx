import { createServer } from 'node:net';
import { parseArgs } from 'node:util';
import { execute } from './commands.mjs';
import { Database } from './database.mjs';
import { encodeReply, ProtocolError, ReplyError, RequestReader } from './protocol.mjs';

const { values } = parseArgs({
  options: {
    port: { type: 'string' },
    dir: { type: 'string' },
  },
});
const port = Number(values.port);
if (!Number.isInteger(port) || port < 1 || port > 65535 || !values.dir) {
  console.error('Usage: node index.mjs --port N --dir DIR');
  process.exit(1);
}

const db = new Database(values.dir);
const sockets = new Set();
const server = createServer(socket => {
  sockets.add(socket);
  socket.setNoDelay(true);
  const reader = new RequestReader();
  const client = { queue: null, queueDirty: false, watched: new Set(), watchDirty: false };

  socket.on('error', () => {
    // Connection failures belong to this client.
  });
  socket.on('close', () => {
    sockets.delete(socket);
    db.unwatch(client);
  });
  socket.on('data', data => {
    reader.append(data);
    processRequests();
  });
  socket.on('drain', () => {
    if (processRequests()) socket.resume();
  });

  function processRequests() {
    try {
      let command;
      while ((command = reader.next()) !== null) {
        if (command.length === 0) continue;
        if (!socket.write(encodeReply(execute(db, client, command)))) {
          socket.pause();
          return false;
        }
      }
      return true;
    } catch (error) {
      if (!(error instanceof ProtocolError)) throw error;
      socket.pause();
      const reply = encodeReply(new ReplyError(`ERR Protocol error: ${error.message}`));
      socket.end(reply, () => socket.destroy());
      return false;
    }
  }
});

process.once('SIGTERM', () => {
  server.close();
  for (const socket of sockets) socket.destroy();
});

server.listen(port, '127.0.0.1');
