/**
 * The merge queue. Submits to the same goals run one at a time, so each is
 * measured against the head it will actually land on and busy goals never
 * livelock on retries. Keys are taken in sorted order, so a submit spanning
 * several goals cannot deadlock against another.
 */
export class Queue {
  readonly #tails = new Map<string, Promise<void>>();

  async run<T>(keys: string[], work: () => Promise<T>): Promise<T> {
    const releases: Array<() => void> = [];
    for (const key of [...new Set(keys)].sort()) releases.push(await this.#acquire(key));
    try {
      return await work();
    } finally {
      for (const release of releases.reverse()) release();
    }
  }

  #acquire(key: string): Promise<() => void> {
    const previous = this.#tails.get(key) ?? Promise.resolve();
    let release = (): void => {};
    const mine = new Promise<void>((done) => (release = done));
    this.#tails.set(key, previous.then(() => mine));
    return previous.then(() => release);
  }
}
