import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const cases = JSON.parse(await readFile(new URL('./breadth-cases.json', import.meta.url), 'utf8'));

const checks = {
  async 'regexparam-B01'() {
    const {keys, pattern} = api.parse('/team/:team/:member?');
    assert.deepEqual(keys, ['team', 'member']);
    assert.deepEqual(pattern.exec('/team/alpha').slice(1), ['alpha', undefined]);
    assert.deepEqual(pattern.exec('/TEAM/alpha/beta/').slice(1), ['alpha', 'beta']);
    assert.equal(pattern.exec('/team//beta'), null);
    assert.equal(pattern.exec('/team/alpha/beta/extra'), null);
  },
  async 'regexparam-B02'() {
    const {keys, pattern} = api.parse('/assets/:release/*');
    assert.deepEqual(keys, ['release', '*']);
    assert.deepEqual(pattern.exec('/assets/v2/css/theme/main.css').slice(1), [
      'v2', 'css/theme/main.css',
    ]);
    assert.equal(pattern.exec('/assets//index.html'), null);
    assert.equal(pattern.exec('/assets/v2'), null);
  },
  async 'regexparam-B03'() {
    assert.equal(api.inject('/video/:title.mp4/:version?/*', {}), '/video/:title.mp4');
    assert.equal(api.inject('/video/:title.mp4/:version?/*', {
      title: 'teaser', '*': 'mobile/small',
    }), '/video/teaser.mp4/mobile/small');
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
