import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const cases = JSON.parse(await readFile(new URL('./supplemental-cases.json', import.meta.url), 'utf8'));
const candidateEntry = process.argv[3] ?? resolve(process.argv[2], 'index.js');
const api = await import(pathToFileURL(candidateEntry).href);

const checks = {
  async 'rosetta-R01'() {
    const a = api.default();
    const b = api.default();
    const old = {gone: true};
    const replacement = {rows: [{text: 'new'}]};
    a.set('en', {nested: old, literal: 'English'});
    a.set('fr', {literal: 'French'});
    const live = a.table('en');
    a.locale('en');
    assert.equal(a.set('en', {nested: replacement}), undefined);
    assert.equal(a.table('en'), live);
    assert.equal(a.t('nested'), replacement);
    assert.equal(a.t(['nested', 'rows', 0, 'text']), 'new');
    assert.equal(a.t('nested.gone'), '');
    live.literal = 'updated';
    assert.equal(a.t('literal', undefined, 'fr'), 'French');
    assert.equal(a.locale(false), 'en');
    assert.equal(a.t('literal'), 'updated');
    assert.equal(b.table('en'), undefined);
    assert.equal(b.t('literal', undefined, 'en'), '');
  },
  async 'rosetta-R02'() {
    const params = Object.freeze({person: Object.freeze({name: 'Zoë'})});
    const answer = {};
    const failure = new Error('translation callback');
    const instance = api.default({en: {
      value(data) { assert.equal(data, params); return answer; },
      broken(data) { assert.equal(data, params); throw failure; },
    }});
    instance.locale('en');
    assert.equal(instance.t('value', params), answer);
    assert.throws(() => instance.t('broken', params), error => error === failure);
    assert.equal(instance.t('value', params), answer);
  },
  async 'rosetta-R03'() {
    const instance = api.default({en: {summary: '{{ data.0.title }}/{{ data.0.count }}/{{ data.0.ready }}/{{ data.1.title }}'}});
    instance.locale('en');
    assert.equal(instance.t('summary'), '///');
    assert.equal(instance.t('summary', {data: [{title: '$& {{ready}}', count: 0, ready: false}, null]}),
      '$& {{ready}}/0/false/');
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
