/** A bounded, insertion-ordered cache with optional per-entry expiration. */
export default class QuickLRU extends Map {
  #items = new Map();
  #maxSize;
  #maxAge;
  #onEviction;

  constructor({maxSize, maxAge = Infinity, onEviction} = {}) {
    super();
    this.#validateSize(maxSize);
    this.#maxSize = maxSize;
    this.#maxAge = maxAge;
    this.#onEviction = onEviction;
  }

  #validateSize(size) {
    if (typeof size !== 'number' || !Number.isFinite(size) || size <= 0 || !Number.isInteger(size)) {
      throw new TypeError('maxSize must be a positive integer');
    }
  }

  #remove(key, entry, notify) {
    this.#items.delete(key);
    if (notify) this.#onEviction?.(key, entry.value);
  }

  #liveEntry(key) {
    const entry = this.#items.get(key);
    if (entry && entry.expiry <= Date.now()) {
      this.#remove(key, entry, true);
      return undefined;
    }
    return entry;
  }

  get maxSize() { return this.#maxSize; }
  get maxAge() { return this.#maxAge; }
  get size() { return this.#items.size; }

  set(key, value, {maxAge = this.#maxAge} = {}) {
    this.#items.delete(key);
    this.#items.set(key, {value, expiry: maxAge === Infinity ? Infinity : Date.now() + maxAge});
    while (this.#items.size > this.#maxSize) {
      const [oldKey, oldEntry] = this.#items.entries().next().value;
      this.#remove(oldKey, oldEntry, true);
    }
    return this;
  }

  get(key) {
    const entry = this.#liveEntry(key);
    if (!entry) return undefined;
    this.#items.delete(key);
    this.#items.set(key, entry);
    return entry.value;
  }

  peek(key) { return this.#liveEntry(key)?.value; }
  has(key) { return this.#liveEntry(key) !== undefined; }
  delete(key) { return this.#items.delete(key); }
  clear() { this.#items.clear(); }

  expiresIn(key) {
    const entry = this.#items.get(key);
    if (!entry) return undefined;
    return entry.expiry === Infinity ? Infinity : Math.max(0, entry.expiry - Date.now());
  }

  *entriesAscending() {
    for (const [key, entry] of this.#items) {
      if (this.#liveEntry(key) === entry) yield [key, entry.value];
    }
  }

  *entriesDescending() {
    for (const [key, entry] of [...this.#items].reverse()) {
      if (this.#liveEntry(key) === entry) yield [key, entry.value];
    }
  }

  entries() { return this.entriesAscending(); }
  [Symbol.iterator]() { return this.entries(); }
  *keys() { for (const [key] of this.entries()) yield key; }
  *values() { for (const [, value] of this.entries()) yield value; }
  forEach(callback, thisArg) {
    for (const [key, value] of this.entries()) callback.call(thisArg, value, key, this);
  }

  resize(newSize) {
    this.#validateSize(newSize);
    this.#maxSize = newSize;
    while (this.#items.size > newSize) {
      const [key, entry] = this.#items.entries().next().value;
      this.#remove(key, entry, true);
    }
  }

  evict(count = 1) {
    // Purge expired entries first so the retained item is live, if one exists.
    for (const [key] of this.#items) this.#liveEntry(key);
    let remaining = Math.min(Math.max(0, Math.floor(count)), Math.max(0, this.#items.size - 1));
    while (remaining-- > 0) {
      const [key, entry] = this.#items.entries().next().value;
      this.#remove(key, entry, true);
    }
  }
}
