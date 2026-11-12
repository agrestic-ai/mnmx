import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const cases = JSON.parse(await readFile(new URL('./supplemental-cases.json', import.meta.url), 'utf8'));
const candidateEntry = process.argv[3] ?? resolve(process.argv[2], 'index.js');
const api = await import(pathToFileURL(candidateEntry).href);

const checks = {
  async 'tinydate-R06'() {
    const render = api.default('{YYYY}/{YY}/{MM}/{DD}');
    assert.equal(render(new Date(1001, 0, 2)), '1001/01/01/02');
  },
  async 'tinydate-R01'() {
    const first = new Date(1999, 11, 31, 23, 59, 59, 999);
    const second = new Date(2000, 0, 1, 0, 0, 0, 0);
    const seen = [];
    const custom = Object.freeze({
      HH(date) { seen.push(date); return date.getHours() + 'h'; },
      custom_token(date) { seen.push(date); return date.getDay(); },
    });
    const pattern = '{YYYY}-{YY}-{MM}-{DD} {HH}:{mm}:{ss}.{fff} [{custom_token}] {HH}';
    const render = api.default(pattern, custom);
    const stock = api.default('{YYYY}-{YY}-{MM}-{DD} {HH}:{mm}:{ss}.{fff}');
    assert.equal(render(first), '1999-99-12-31 23h:59:59.999 [5] 23h');
    assert.equal(stock(first), '1999-99-12-31 23:59:59.999');
    assert.equal(render(second), '2000-00-01-01 0h:00:00.000 [6] 0h');
    assert.equal(stock(second), '2000-00-01-01 00:00:00.000');
    assert.equal(seen.length, 6);
    seen.slice(0, 3).forEach(date => assert.equal(date, first));
    seen.slice(3).forEach(date => assert.equal(date, second));
  },
  async 'tinydate-R02'() {
    const render = api.default('before {toString} after', {});
    assert.equal(typeof render, 'function');
    assert.throws(() => render(new Date(2025, 0, 2)), TypeError);
  },
  async 'tinydate-R03'() {
    const NativeDate = globalThis.Date;
    let now = new NativeDate(2003, 3, 5, 6, 7, 8, 9);
    globalThis.Date = class extends NativeDate {
      constructor(...args) { super(...(args.length ? args : [now.getTime()])); }
    };
    try {
      const render = api.default('YYYY {YYYY} {HH}:{mm}:{ss}.{fff}');
      assert.equal(render(), 'YYYY 2003 06:07:08.009');
      now = new NativeDate(2004, 4, 6, 7, 8, 9, 10);
      assert.equal(render(), 'YYYY 2004 07:08:09.010');
      assert.equal(render(new NativeDate(2000, 0, 1)), 'YYYY 2000 00:00:00.000');
    } finally { globalThis.Date = NativeDate; }
  },
  async 'tinydate-R05'() {
    const text = 'literal YYYY} followed by text';
    assert.equal(api.default(text)(new Date(2025, 0, 2)), text);
  },
};

const results = [];
for (const {id, goalId, entryId} of cases) {
  let timeout;
  try {
    await Promise.race([
      checks[id](),
      new Promise((_, reject) => {
        timeout = setTimeout(() => reject(new Error('Case exceeded 3000 ms')), 3000);
      }),
    ]);
    results.push({id, goalId, entryId, status: 'pass', detail: 'Observable assertions passed.'});
  } catch (error) {
    results.push({id, goalId, entryId, status: 'fail', detail: String(error)});
  } finally {
    clearTimeout(timeout);
  }
}
console.log(JSON.stringify(results, null, 2));
