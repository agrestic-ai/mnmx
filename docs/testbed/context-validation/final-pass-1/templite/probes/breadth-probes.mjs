import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const cases = JSON.parse(await readFile(new URL('./breadth-cases.json', import.meta.url), 'utf8'));

const checks = {
  async 'templite-B01'() {
    const main = api.default;
    const values = [{text: '雪'}, , [{text: '月'}]];
    assert.equal(main('{{0.text}}{{ 1.text }}{{2.0.text}}', values), '雪月');
  },
  async 'templite-B02'() {
    const main = api.default;
    const values = Object.freeze({
      data: Object.freeze([Object.freeze({text: '🪴'})]),
    });
    const template = '{ start\n{{data.0.text}}{{data.0.text}}\nend }';
    const expected = '{ start\n🪴🪴\nend }';
    assert.equal(main(template, values), expected);
    assert.equal(main(template, values), expected);
    assert.equal(values.data[0].text, '🪴');
  },
  async 'templite-B03'() {
    const main = api.default;
    const value = '$& $1 <b>ñ</b>';
    assert.equal(main('a{{value}}b{{value}}', {value}), 'a' + value + 'b' + value);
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
