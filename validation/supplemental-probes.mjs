import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const cases = JSON.parse(await readFile(new URL('./supplemental-cases.json', import.meta.url), 'utf8'));
const candidateEntry = process.argv[3] ?? resolve(process.argv[2], 'index.js');
const api = await import(pathToFileURL(candidateEntry).href);

const checks = {
  async 'regexparam-R01'() {
    const {keys, pattern} = api.parse('/teams/:team/users/:user');
    assert.deepEqual(keys, ['team', 'user']);
    assert.deepEqual(pattern.exec('/TEAMS/α/Users/Beta/')?.slice(1), ['α', 'Beta']);
    for (const path of ['teams/a/users/b', '/teams/a/user/b', '/teams/a/users', '/teams/a/users/b/more']) {
      assert.equal(pattern.test(path), false, path);
    }
  },
  async 'regexparam-R02'() {
    const {keys, pattern} = api.parse('/resources/:id?', true);
    assert.deepEqual(keys, ['id']);
    assert.deepEqual(pattern.exec('/resources')?.slice(1), [undefined]);
    assert.deepEqual(pattern.exec('/resources/alpha/child')?.slice(1), ['alpha']);
    assert.equal(pattern.test('/resourcesXYZ/alpha'), false);
    assert.equal(pattern.test('resources/alpha'), false);
    const regexp = /^x(?<label>y)$/g;
    const supplied = api.parse(regexp, true);
    assert.equal(supplied.pattern, regexp);
    assert.equal(supplied.keys, false);
  },
  async 'regexparam-R03'() {
    assert.equal(api.inject('/resources/:id/:detail?/*/', {}), '/resources/:id/');
    assert.equal(api.inject('/store/:dir/:movie.mp4/', {dir: 'α'}), '/store/α/:movie.mp4/');
    assert.equal(api.inject('/store/:dir/:movie.mp4/', {dir: 'α', movie: 'demo'}), '/store/α/demo.mp4/');
    assert.throws(() => api.inject('/store/*'), TypeError);
    assert.equal(api.inject('/store/plain/'), '/store/plain/');
  },
  async 'regexparam-R04'() {
    const {keys, pattern} = api.parse('/media/:kind/:file.mp4');
    assert.deepEqual(keys, ['kind', 'file']);
    assert.deepEqual(pattern.exec('/media/video/demo.final.MP4')?.slice(1), ['video', 'demo.final']);
    for (const path of ['/media/video/demoXmp4', '/media/video/demo.mov', '/media/video/demo.mp4/extra']) {
      assert.equal(pattern.test(path), false, path);
    }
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
