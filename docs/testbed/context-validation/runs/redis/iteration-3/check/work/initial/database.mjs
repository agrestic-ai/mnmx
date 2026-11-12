import {
  closeSync, fsyncSync, openSync, readFileSync, renameSync, unlinkSync, writeFileSync,
} from 'node:fs';
import { join } from 'node:path';

const SNAPSHOT = 'snapshot.json';

export class Database {
  #records = new Map();
  #watchers = new Map();

  constructor(directory) {
    this.directory = directory;
    let data;
    try {
      data = readFileSync(join(directory, SNAPSHOT), 'utf8');
    } catch (error) {
      if (error.code === 'ENOENT') return;
      throw error;
    }

    const snapshot = JSON.parse(data);
    if (snapshot.version !== 1) throw new Error('Unsupported snapshot version');
    const now = BigInt(Date.now());
    for (const [key, type, encodedDeadline, encodedValue] of snapshot.records) {
      const deadline = encodedDeadline === null ? null : BigInt(encodedDeadline);
      if (deadline !== null && deadline <= now) continue;
      this.#records.set(decodeKey(key), {
        type,
        deadline,
        value: decodeValue(type, encodedValue),
      });
    }
  }

  get(key, now) {
    const record = this.#records.get(key);
    if (record && record.deadline !== null && record.deadline <= now) {
      this.delete(key);
      return undefined;
    }
    return record;
  }

  replace(key, type, value, deadline = null) {
    const record = { type, value, deadline };
    this.#records.set(key, record);
    this.changed(key);
    return record;
  }

  delete(key) {
    if (!this.#records.delete(key)) return false;
    this.changed(key);
    return true;
  }

  changed(key) {
    for (const client of this.#watchers.get(key) ?? []) client.watchDirty = true;
  }

  watch(client, key, now) {
    this.get(key, now);
    if (client.watched.has(key)) return;
    client.watched.add(key);
    let clients = this.#watchers.get(key);
    if (!clients) {
      clients = new Set();
      this.#watchers.set(key, clients);
    }
    clients.add(client);
  }

  unwatch(client) {
    for (const key of client.watched) {
      const clients = this.#watchers.get(key);
      clients.delete(client);
      if (clients.size === 0) this.#watchers.delete(key);
    }
    client.watched.clear();
    client.watchDirty = false;
  }

  checkWatches(client, now) {
    for (const key of client.watched) this.get(key, now);
    return client.watchDirty;
  }

  save(now) {
    const records = [];
    for (const key of this.#records.keys()) {
      const record = this.get(key, now);
      if (record) {
        records.push([
          encodeKey(key),
          record.type,
          record.deadline?.toString() ?? null,
          encodeValue(record.type, record.value),
        ]);
      }
    }

    const destination = join(this.directory, SNAPSHOT);
    const temporary = join(this.directory, `.${SNAPSHOT}.${process.pid}.tmp`);
    try {
      const file = openSync(temporary, 'w', 0o600);
      try {
        writeFileSync(file, JSON.stringify({ version: 1, records }));
        fsyncSync(file);
      } finally {
        closeSync(file);
      }
      renameSync(temporary, destination);
      const directory = openSync(this.directory, 'r');
      try {
        fsyncSync(directory);
      } finally {
        closeSync(directory);
      }
    } catch (error) {
      try {
        unlinkSync(temporary);
      } catch {
        // A failed save may have occurred before creation or after rename.
      }
      throw error;
    }
  }
}

function encodeBytes(value) {
  return value.toString('base64');
}

function decodeBytes(value) {
  return Buffer.from(value, 'base64');
}

function encodeKey(key) {
  return Buffer.from(key, 'latin1').toString('base64');
}

function decodeKey(key) {
  return Buffer.from(key, 'base64').toString('latin1');
}

function encodeValue(type, value) {
  switch (type) {
    case 'string': return encodeBytes(value);
    case 'list': return value.map(encodeBytes);
    case 'set': return Array.from(value, encodeKey);
    case 'hash': return Array.from(value, ([key, bytes]) => [encodeKey(key), encodeBytes(bytes)]);
    default: throw new Error(`Unsupported data type: ${type}`);
  }
}

function decodeValue(type, value) {
  switch (type) {
    case 'string': return decodeBytes(value);
    case 'list': return value.map(decodeBytes);
    case 'set': return new Set(value.map(decodeKey));
    case 'hash': return new Map(value.map(([key, bytes]) => [decodeKey(key), decodeBytes(bytes)]));
    default: throw new Error(`Unsupported data type: ${type}`);
  }
}
