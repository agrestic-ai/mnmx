# RESP2 compatibility slice

Run with Node.js (no third-party dependencies):

```sh
node index.mjs --port 6379 --dir /path/to/existing/directory
```

The server listens on IPv4 loopback and runs until SIGTERM. `SAVE` synchronously writes a snapshot to the supplied directory, and SIGTERM also saves. The snapshot is loaded on startup. It is an internal JSON encoding, not an RDB file.

The supported commands and forms are PING, ECHO, SET with NX/XX and PX, GET, MSET, MGET, INCR, DEL, EXISTS, TYPE, HSET, HGET, HGETALL, HDEL, LPUSH, RPUSH, LRANGE, LPOP, RPOP, SADD, SREM, SCARD, SMEMBERS, PEXPIRE, PTTL, PERSIST, MULTI, EXEC, DISCARD, WATCH, UNWATCH, and SAVE. This is a bounded RESP2 implementation, not a general Redis replacement.

Run the integration suite with `node --test`; it opens local loopback sockets and starts child server processes.
