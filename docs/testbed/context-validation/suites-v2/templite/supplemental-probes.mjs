import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const cases = JSON.parse(await readFile(new URL('./supplemental-cases.json', import.meta.url), 'utf8'));
const candidateEntry = process.argv[3] ?? resolve(process.argv[2], 'index.js');
const api = await import(pathToFileURL(candidateEntry).href);

const checks = {
  async 'templite-R01'() {
    const source = '«{{ 人.0.名前 }}» {{ 人.1.名前 }}|{{ 人.2.名前 }}\n{{ 人.0.名前 }}';
    const values = Object.freeze({人: Object.freeze([Object.freeze({名前: 'Zoë'}), , null])});
    assert.equal(api.default(source, values), '«Zoë» |\nZoë');
    assert.equal(1 in values.人, false);
    assert.equal(values.人[2], null);
  },
  async 'templite-R02'() {
    const hints = [];
    const values = Object.freeze({
      text: Object.freeze({[Symbol.toPrimitive](hint) { hints.push(hint); return '<x>$& {{second}}'; }}),
      second: false,
      array: Object.freeze([1, 2]),
      number: 3n,
    });
    assert.equal(api.default('{{text}}|{{second}}|{{array}}|{{number}}|{{text}}', values),
      '<x>$& {{second}}|false|1,2|3|<x>$& {{second}}');
    assert.deepEqual(hints, ['string', 'string']);
  },
  async 'templite-R03'() {
    const template = 'prefix {x}\r\n{{ x }}\nleft } and { right\t{{missing}}';
    assert.equal(api.default(template, Object.freeze({x: 0})), 'prefix {x}\r\n0\nleft } and { right\t');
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
