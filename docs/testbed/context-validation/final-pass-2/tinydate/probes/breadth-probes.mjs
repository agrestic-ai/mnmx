import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const cases = JSON.parse(await readFile(new URL('./breadth-cases.json', import.meta.url), 'utf8'));

const checks = {
  async 'tinydate-B01'() {
    const main = api.default;
    const render = main('{YYYY}-{YY}-{MM}-{DD} {HH}:{mm}:{ss}.{fff}');
    assert.equal(render(new Date(1000, 0, 2, 1, 2, 3, 4)), '1000-00-01-02 01:02:03.004');
    assert.equal(render(new Date(9999, 11, 31, 23, 59, 58, 987)), '9999-99-12-31 23:59:58.987');
  },
  async 'tinydate-B02'() {
    const main = api.default;
    const date = new Date(2024, 0, 2);
    const unknown = main('{YYYY}/{OTHER}');
    const defined = main('{YYYY}/{OTHER}', {OTHER: () => 'available'});
    assert.equal(defined(date), '2024/available');
    assert.throws(() => unknown(date), TypeError);
  },
  async 'tinydate-B03'() {
    const main = api.default;
    const date = new Date(2024, 6, 2);
    const first = main('{MM}{MM}/{extra}', {MM: () => 'x', extra: value => value.getDate()});
    const second = main('{MM}/{extra}', {MM: () => 'y', extra: () => 0});
    const builtIn = main('{MM}');
    assert.equal(first(date), 'xx/2');
    assert.equal(second(date), 'y/0');
    assert.equal(builtIn(date), '07');
  },
};

const candidate = process.argv[2];
const entry = process.argv[3] ?? resolve(candidate, 'index.js');
const api = await import(pathToFileURL(entry).href);
const results = [];

for (const entry of cases) {
  let timer;
  try {
    await Promise.race([
      checks[entry.id](),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error('Case exceeded 3000 ms')), 3000);
      }),
    ]);
    results.push({...entry, status: 'pass', detail: entry.scenario});
  } catch (error) {
    results.push({...entry, status: 'fail', detail: error?.stack ?? String(error)});
  } finally {
    clearTimeout(timer);
  }
}
console.log(JSON.stringify(results, null, 2));
