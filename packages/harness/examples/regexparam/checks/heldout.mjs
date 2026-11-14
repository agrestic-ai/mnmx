import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const cases = JSON.parse(readFileSync(new URL('./heldout-cases.json', import.meta.url)));
const checks = [
  api => {const {keys,pattern}=api.parse('/Gallery/Items');assert.deepEqual(keys,[]);for(const s of ['/gallery/items','/GALLERY/ITEMS/'])assert.ok(pattern.test(s));for(const s of ['Gallery/Items','/gallery/items/more','/gallery/itemship'])assert.ok(!pattern.test(s));},
  api => {const {keys,pattern}=api.parse('');assert.deepEqual(keys,[]);assert.ok(pattern.test(''));assert.ok(pattern.test('/'));assert.ok(!pattern.test('/x'));},
  api => {const {keys,pattern}=api.parse('/team/:team/user/:user');assert.deepEqual(keys,['team','user']);assert.deepEqual(pattern.exec('/team/blue/user/Ada').slice(1),['blue','Ada']);assert.ok(!pattern.test('/team//user/Ada'));},
  api => {const {keys,pattern}=api.parse('/archive/:month?');assert.deepEqual(keys,['month']);assert.ok(pattern.test('/archive'));assert.equal(pattern.exec('/archive/november')[1],'november');assert.ok(!pattern.test('/archive/november/extra'));},
  api => {const {keys,pattern}=api.parse('/watch/:clip.mp4');assert.deepEqual(keys,['clip']);assert.equal(pattern.exec('/watch/holiday.mp4')[1],'holiday');assert.ok(!pattern.test('/watch/holiday.mp3'));},
  api => {const r=api.parse('/files/*');assert.deepEqual(r.keys,['*']);assert.equal(r.pattern.exec('/files/red/blue/green')[1],'red/blue/green');assert.ok(api.parse('/files/*?').pattern.test('/files'));},
  api => {const r=api.parse('/reports/:year',true);assert.ok(r.pattern.test('/reports/2026/months'));assert.ok(!r.pattern.test('/reportship/2026'));assert.ok(!api.parse('/reports',true).pattern.test('/reportship'));},
  api => {const input=/item-(\d+)/iy;const r=api.parse(input);assert.equal(r.keys,false);assert.equal(r.pattern,input);assert.equal(api.parse(input,true).pattern,input);},
  api => {assert.equal(api.inject('/watch/:clip.mp4/*/',{clip:'holiday','*':'red/blue'}),'/watch/holiday.mp4/red/blue/');assert.equal(api.inject('/team/:team/user/:user',{team:'blue',user:'Ada'}),'/team/blue/user/Ada');},
  api => {assert.equal(api.inject('/team/:team/:user?',{}),'/team/:team');assert.equal(api.inject('/team/:team/*',{}),'/team/:team');assert.equal(api.inject('/team/:team/:user?/*/',{}),'/team/:team/');assert.equal(api.inject('/team/:user?/edit',{}),'/team/edit');},
  api => {assert.throws(()=>api.inject('/team/:team'),TypeError);assert.throws(()=>api.inject('/files/*'),TypeError);},
];

let api, error;
try {api=await import(pathToFileURL(resolve(process.argv[2],'index.js')).href);} catch(e) {error=e;}
const rows=[];
for(let i=0;i<cases.length;i++) {
  const {id,goalId,entryId,scenario}=cases[i];
  try {if(error)throw error;checks[i](api);rows.push({id,goalId,entryId,status:'pass',detail:scenario});}
  catch(e){rows.push({id,goalId,entryId,status:'fail',detail:e.stack||String(e)});}
}
console.log(JSON.stringify(rows,null,2));
