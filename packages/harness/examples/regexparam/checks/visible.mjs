import assert from 'node:assert/strict';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
export async function run(candidateRoot, options = {}) {
  let api;
  try { api = options.module || await import(pathToFileURL(resolve(candidateRoot, 'index.js')).href); }
  catch (err) { return cases.map(c => ({ id:c.id,goalId:c.goalId,entryId:c.entryId,status:'unsupported',detail:'Cannot import public index.js: '+err.message })); }
  const fn=api.default;
  const results=[];
  for (const c of cases) {
    try { await c.check(api,fn);results.push({id:c.id,goalId:c.goalId,entryId:c.entryId,status:'pass',detail:c.scenario}); }
    catch (err) { results.push({id:c.id,goalId:c.goalId,entryId:c.entryId,status:'fail',detail:err.stack || String(err)}); }
  }
  return results;
}
const cases = [
  { ...{"id": "regexparam-C01", "goalId": "regexparam-parse", "entryId": "static-route", "scenario": "Static routes match case insensitively, permit one trailing slash, and reject extra segments or absent leading slash.", "expected": "Static routes match case insensitively, permit one trailing slash, and reject extra segments or absent leading slash."},check:async(api,fn)=>{let r=api.parse('Books');assert.deepEqual(r.keys,[]);assert.ok(r.pattern.test('/books/'));assert.ok(!r.pattern.test('/books/x'));assert.ok(!r.pattern.test('Books'));}},
  { ...{"id": "regexparam-C02", "goalId": "regexparam-parse", "entryId": "root-route", "scenario": "Root route accepts / and empty path.", "expected": "Root route accepts / and empty path."},check:async(api,fn)=>{let r=api.parse('/');assert.deepEqual(r.keys,[]);assert.ok(r.pattern.test('/'));assert.ok(r.pattern.test(''));}},
  { ...{"id": "regexparam-C03", "goalId": "regexparam-parse", "entryId": "named-parameters", "scenario": "Named parameters capture one nonempty segment each and keys preserve encounter order.", "expected": "Named parameters capture one nonempty segment each and keys preserve encounter order."},check:async(api,fn)=>{let r=api.parse('/u/:id/:part');assert.deepEqual(r.keys,['id','part']);assert.deepEqual(r.pattern.exec('/u/123/home').slice(1),['123','home']);assert.ok(!r.pattern.test('/u/123'));}},
  { ...{"id": "regexparam-C04", "goalId": "regexparam-parse", "entryId": "optional-parameter", "scenario": "Optional trailing named segment may be absent or present.", "expected": "Optional trailing named segment may be absent or present."},check:async(api,fn)=>{let r=api.parse('/u/:id?');assert.ok(r.pattern.test('/u'));assert.equal(r.pattern.exec('/u/7')[1],'7');}},
  { ...{"id": "regexparam-C05", "goalId": "regexparam-parse", "entryId": "suffix-parameter", "scenario": "A parameter with .mp4 suffix captures its stem and rejects other suffixes.", "expected": "A parameter with .mp4 suffix captures its stem and rejects other suffixes."},check:async(api,fn)=>{let r=api.parse('/v/:title.mp4');assert.deepEqual(r.keys,['title']);assert.equal(r.pattern.exec('/v/demo.mp4')[1],'demo');assert.ok(!r.pattern.test('/v/demo.mp3'));}},
  { ...{"id": "regexparam-C06", "goalId": "regexparam-parse", "entryId": "wildcards", "scenario": "Wildcard key is * and capture includes multiple path segments; optional wildcard permits missing slash.", "expected": "Wildcard key is * and capture includes multiple path segments; optional wildcard permits missing slash."},check:async(api,fn)=>{let r=api.parse('/a/*');assert.deepEqual(r.keys,['*']);assert.equal(r.pattern.exec('/a/b/c')[1],'b/c');assert.ok(api.parse('/a/*?').pattern.test('/a'));}},
  { ...{"id": "regexparam-C07", "goalId": "regexparam-parse", "entryId": "loose-boundary", "scenario": "Loose matching permits following path segments but does not match partial segment prefixes.", "expected": "Loose matching permits following path segments but does not match partial segment prefixes."},check:async(api,fn)=>{let r=api.parse('/u',true);assert.ok(r.pattern.test('/u/x'));assert.ok(!r.pattern.test('/user'));}},
  { ...{"id": "regexparam-C08", "goalId": "regexparam-parse", "entryId": "regexp-pass-through", "scenario": "RegExp input is returned by identity and keys is false; loose has no effect.", "expected": "RegExp input is returned by identity and keys is false; loose has no effect."},check:async(api,fn)=>{let re=/abc/g;let r=api.parse(re,true);assert.equal(r.pattern,re);assert.equal(r.keys,false);}},
  { ...{"id": "regexparam-C09", "goalId": "regexparam-inject", "entryId": "inject-values", "scenario": "Injection substitutes named and wildcard values, retaining suffixes and trailing slash.", "expected": "Injection substitutes named and wildcard values, retaining suffixes and trailing slash."},check:async(api,fn)=>{assert.equal(api.inject('/v/:name.mp4/*/',{name:'demo','*':'a/b'}),'/v/demo.mp4/a/b/');}},
  { ...{"id": "regexparam-C10", "goalId": "regexparam-inject", "entryId": "inject-missing", "scenario": "Absent required value retains the :name marker; absent optional and wildcard segments disappear.", "expected": "Absent required value retains the :name marker; absent optional and wildcard segments disappear."},check:async(api,fn)=>{assert.equal(api.inject('/a/:id/:opt?/*',{}),'/a/:id');}},
  { ...{"id": "regexparam-C11", "goalId": "regexparam-inject", "entryId": "inject-no-values", "scenario": "Injecting a parameterized route without values throws TypeError.", "expected": "Injecting a parameterized route without values throws TypeError."},check:async(api,fn)=>{assert.throws(()=>api.inject('/:x'),TypeError);}},
];
if (process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))) console.log(JSON.stringify(await run(process.argv[2] || '.'),null,2));
