import { createServer } from "node:net";
import { Database } from "./database.mjs";
import { runCommand } from "./commands.mjs";
import { encode, error, ProtocolError, RequestParser } from "./resp.mjs";

function parseOptions(args) {
  const options = new Map();
  for (let i = 0; i < args.length; i += 2) {
    const name = args[i];
    const value = args[i + 1];
    if (!["--port", "--dir"].includes(name) || options.has(name) || !value) {
      throw new Error("Usage: node index.mjs --port N --dir DIR");
    }
    options.set(name, value);
  }
  const port = Number(options.get("--port"));
  const directory = options.get("--dir");
  if (!directory || !Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("Usage: node index.mjs --port N --dir DIR");
  }
  return { port, directory };
}

const { port, directory } = parseOptions(process.argv.slice(2));
const db = new Database(directory);
const sockets = new Set();
let stopping = false;

const server = createServer(socket => {
  if (stopping) {
    socket.destroy();
    return;
  }

  const parser = new RequestParser();
  const client = { queue: null, queueDirty: false, watches: new Set(), watchDirty: false };
  sockets.add(socket);
  socket.setNoDelay(true);
  socket.on("error", () => socket.destroy());
  socket.on("close", () => {
    sockets.delete(socket);
    db.unwatch(client);
  });

  let protocolFailed = false;
  socket.on("data", chunk => {
    if (stopping || protocolFailed) return;
    try {
      parser.push(chunk, args => {
        const now = BigInt(Date.now());
        const reply = runCommand(db, client, args, now);
        socket.write(encode(reply));
      });
    } catch (cause) {
      if (!(cause instanceof ProtocolError)) throw cause;
      protocolFailed = true;
      socket.end(encode(error(`ERR Protocol error: ${cause.message}`)));
    }
  });
});

function shutdown() {
  if (stopping) return;
  stopping = true;
  server.close();
  try {
    db.save(BigInt(Date.now()));
  } catch (cause) {
    console.error("Shutdown snapshot write failed:", cause);
    process.exitCode = 1;
  }
  for (const socket of sockets) socket.destroy();
}

process.on("SIGTERM", shutdown);
server.listen(port, "127.0.0.1");
