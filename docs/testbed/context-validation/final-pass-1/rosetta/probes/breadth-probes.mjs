import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const cases = JSON.parse(await readFile(new URL('./breadth-cases.json', import.meta.url), 'utf8'));

const checks = {
  async 'rosetta-B01'() {
    const main = api.default;
    const instance = main({en: {label: 'Label'}, fr: {other: 'Autre'}});
    instance.locale('en');
    assert.equal(instance.t('label', undefined, 'fr'), '');
    assert.equal(instance.t('label', undefined, 'de'), '');
    assert.equal(instance.locale(), 'en');
    assert.equal(instance.t('label'), 'Label');
  },
  async 'rosetta-B02'() {
    const main = api.default;
    const instance = main({fr: {
      summary: 'État {{ rows.1.count }} / {{rows.1.active}} / {{rows.1.note}} / {{rows.8.text}}',
    }});
    instance.locale('fr');
    assert.equal(instance.t('summary', {rows: [null, {count: 0, active: false, note: null}]}),
      'État 0 / false /  / ');
  },
  async 'rosetta-B03'() {
    const main = api.default;
    const instance = main();
    instance.set('en', {first: 'A', nested: {old: true}});
    const replacement = {next: true};
    instance.set('en', {nested: replacement, second: 'B'});
    const table = instance.table('en');
    assert.equal(table.nested, replacement);
    assert.equal(table.nested.old, undefined);

    table.first = 'Changed';
    assert.equal(instance.t('first', undefined, 'en'), 'Changed');
    assert.equal(instance.t('second', undefined, 'en'), 'B');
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
