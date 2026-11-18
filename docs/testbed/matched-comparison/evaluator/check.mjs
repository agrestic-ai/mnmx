import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const cases = JSON.parse(readFileSync(new URL('./cases.json', import.meta.url), 'utf8'));
const probes = {
  'fresh-01': ({ parse }) => {
    const result = parse('/teams/:org/:member/:role');
    assert.deepEqual(result.keys, ['org', 'member', 'role']);
    assert.deepEqual(result.pattern.exec('/TEAMS/acme/alice/dev/').slice(1), ['acme', 'alice', 'dev']);
  },
  'fresh-02': ({ parse }) => assert.equal(parse('/teams/:org/:member/:role').pattern.test('/teams/acme//dev'), false),
  'fresh-03': ({ parse }) => {
    const { pattern } = parse('/catalog/:item?');
    assert.ok(pattern.test('/catalog/'));
    assert.equal(pattern.exec('/catalog/plum')[1], 'plum');
    assert.ok(!pattern.test('/catalog/plum/fresh'));
  },
  'fresh-04': ({ parse }) => {
    const { pattern } = parse('/archive/:clip.mp4');
    assert.equal(pattern.exec('/archive/CUT-45.MP4/')[1], 'CUT-45');
    assert.ok(!pattern.test('/archive/CUT-45.mp4.bak'));
  },
  'fresh-05': ({ parse }) => {
    const { pattern, keys } = parse('/files/:bucket/*?');
    assert.deepEqual(keys, ['bucket', '*']);
    assert.equal(pattern.exec('/files/photos')[1], 'photos');
    assert.deepEqual(pattern.exec('/files/photos/2024/day1/image.png').slice(1), ['photos', '2024/day1/image.png']);
  },
  'fresh-06': ({ parse }) => {
    const { pattern } = parse('/teams/settings', true);
    assert.ok(pattern.test('/teams/settings/members'));
    assert.ok(!pattern.test('/teams/settings-old/members'));
  },
  'fresh-07': ({ inject }) => assert.equal(
    inject('/archive/:year/:clip.mp4/*/', { year: '2025', clip: 'day-1', '*': 'raw/hd' }),
    '/archive/2025/day-1.mp4/raw/hd/',
  ),
  'fresh-08': ({ inject }) => assert.equal(inject('/teams/:org/:member?/*', { org: 'acme' }), '/teams/acme'),
  'fresh-09': ({ parse }) => {
    const { pattern, keys } = parse('/Shop/Catalog/');
    assert.deepEqual(keys, []);
    assert.ok(pattern.test('/shop/catalog/'));
    assert.ok(!pattern.test('/shop/catalog//'));
    assert.ok(!pattern.test('shop/catalog'));
  },
  'fresh-10': ({ parse }) => {
    const expression = /shop/iy;
    expression.lastIndex = 3;
    assert.deepEqual(parse(expression, true), { keys: false, pattern: expression });
    assert.equal(expression.lastIndex, 3);
  },
  'fresh-11': ({ inject }) => assert.throws(() => inject('/archive/:clip.mp4/*'), TypeError),
  'fresh-12': ({ parse }) => {
    const { pattern } = parse('/');
    assert.ok(pattern.test(''));
    assert.ok(pattern.test('/'));
    assert.ok(!pattern.test('/anything'));
  },
};
let api;
let importError;
try {
  api = await import(pathToFileURL(resolve(process.argv[2], 'index.js')).href);
} catch (error) {
  importError = error.message;
}
const results = cases.map(({ id, goalId, entryId }) => {
  if (importError) return { id, goalId, entryId, status: 'unsupported', detail: importError };
  try {
    probes[id](api);
    return { id, goalId, entryId, status: 'pass', detail: 'Expected public behavior observed' };
  } catch (error) {
    return { id, goalId, entryId, status: 'fail', detail: error.message };
  }
});
console.log(JSON.stringify(results));
