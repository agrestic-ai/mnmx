import {
  closeSync,
  fsyncSync,
  openSync,
  readFileSync,
  renameSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";

const encodeBytes = bytes => bytes.toString("base64");
const decodeBytes = text => Buffer.from(text, "base64");

export class List {
  #items = new Map();
  #first = 0;
  #end = 0;

  get length() {
    return this.#end - this.#first;
  }

  pushLeft(value) {
    this.#items.set(--this.#first, value);
  }

  pushRight(value) {
    this.#items.set(this.#end++, value);
  }

  popLeft() {
    return this.#remove(this.#first++);
  }

  popRight() {
    return this.#remove(--this.#end);
  }

  #remove(index) {
    const value = this.#items.get(index);
    this.#items.delete(index);
    return value;
  }

  range(start, end) {
    const result = [];
    for (let index = start; index < end; index++) {
      result.push(this.#items.get(this.#first + index));
    }
    return result;
  }
}

export class Database {
  #entries = new Map();
  #watchers = new Map();

  constructor(directory) {
    this.directory = directory;
    this.path = join(directory, "state.json");
    this.#restore();
  }

  get(key, now) {
    const entry = this.#entries.get(key);
    if (entry && entry.expiresAt !== null && entry.expiresAt < now) {
      this.delete(key);
      return undefined;
    }
    return entry;
  }

  set(key, type, value, expiresAt = null) {
    this.#entries.set(key, { type, value, expiresAt });
    this.changed(key);
  }

  delete(key) {
    if (!this.#entries.delete(key)) return false;
    this.changed(key);
    return true;
  }

  changed(key) {
    for (const client of this.#watchers.get(key) ?? []) {
      client.watchDirty = true;
    }
  }

  watch(client, keys, now) {
    for (const key of keys) {
      this.get(key, now);
      if (client.watches.has(key)) continue;
      client.watches.add(key);
      if (!this.#watchers.has(key)) this.#watchers.set(key, new Set());
      this.#watchers.get(key).add(client);
    }
  }

  unwatch(client) {
    for (const key of client.watches) {
      const watchers = this.#watchers.get(key);
      watchers.delete(client);
      if (watchers.size === 0) this.#watchers.delete(key);
    }
    client.watches.clear();
    client.watchDirty = false;
  }

  save(now) {
    const entries = [];
    for (const [key] of this.#entries) {
      const entry = this.get(key, now);
      if (!entry) continue;
      entries.push([key, entry.type, entry.expiresAt?.toString() ?? null, serialize(entry)]);
    }

    const temporary = `${this.path}.tmp`;
    let descriptor;
    try {
      descriptor = openSync(temporary, "w", 0o600);
      writeFileSync(descriptor, JSON.stringify({ version: 1, entries }));
      fsyncSync(descriptor);
      closeSync(descriptor);
      descriptor = undefined;
      renameSync(temporary, this.path);
      const directory = openSync(this.directory, "r");
      try {
        fsyncSync(directory);
      } finally {
        closeSync(directory);
      }
    } catch (cause) {
      if (descriptor !== undefined) {
        try { closeSync(descriptor); } catch {}
      }
      try { unlinkSync(temporary); } catch {}
      throw cause;
    }
  }

  #restore() {
    let data;
    try {
      data = readFileSync(this.path, "utf8");
    } catch (cause) {
      if (cause.code === "ENOENT") return;
      throw cause;
    }
    const state = JSON.parse(data);
    if (state.version !== 1) throw new Error("Unsupported snapshot version");
    const now = BigInt(Date.now());
    for (const [key, type, deadline, value] of state.entries) {
      const expiresAt = deadline === null ? null : BigInt(deadline);
      if (expiresAt !== null && expiresAt < now) continue;
      this.set(key, type, deserialize(type, value), expiresAt);
    }
  }
}

function serialize({ type, value }) {
  switch (type) {
    case "string":
      return encodeBytes(value);
    case "hash":
      return Array.from(value, ([field, bytes]) => [field, encodeBytes(bytes)]);
    case "list":
      return value.range(0, value.length).map(encodeBytes);
    case "set":
      return Array.from(value);
    default:
      throw new Error(`Unsupported data type: ${type}`);
  }
}

function deserialize(type, value) {
  switch (type) {
    case "string":
      return decodeBytes(value);
    case "hash":
      return new Map(value.map(([field, text]) => [field, decodeBytes(text)]));
    case "list": {
      const list = new List();
      for (const text of value) list.pushRight(decodeBytes(text));
      return list;
    }
    case "set":
      return new Set(value);
    default:
      throw new Error(`Unsupported data type: ${type}`);
  }
}
