import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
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
  { ...{"id": "qss-C01", "goalId": "qss-encode", "entryId": "scalar-values", "scenario": "Encode flat string, number and boolean values in enumeration order.", "expected": "Encode flat string, number and boolean values in enumeration order."},check:async(api,fn)=>{assert.equal(api.encode({name:'Ada',n:2,ok:false}),'name=Ada&n=2&ok=false');}},
  { ...{"id": "qss-C02", "goalId": "qss-encode", "entryId": "escaped-values", "scenario": "URI encode keys and values including spaces, ampersands and Unicode.", "expected": "URI encode keys and values including spaces, ampersands and Unicode."},check:async(api,fn)=>{assert.equal(api.encode({'a b':'x&é'}),'a%20b=x%26%C3%A9');}},
  { ...{"id": "qss-C03", "goalId": "qss-encode", "entryId": "array-values", "scenario": "Arrays produce repeated key/value pairs; empty arrays produce no pairs.", "expected": "Arrays produce repeated key/value pairs; empty arrays produce no pairs."},check:async(api,fn)=>{assert.equal(api.encode({tag:['a','b'],empty:[]}),'tag=a&tag=b');}},
  { ...{"id": "qss-C04", "goalId": "qss-encode", "entryId": "undefined-values", "scenario": "Undefined scalar values are omitted; null serializes as null text.", "expected": "Undefined scalar values are omitted; null serializes as null text."},check:async(api,fn)=>{assert.equal(api.encode({skip:undefined,x:null}),'x=null');}},
  { ...{"id": "qss-C05", "goalId": "qss-encode", "entryId": "literal-prefix", "scenario": "Prefix is prepended literally with no automatic separator; empty input preserves prefix.", "expected": "Prefix is prepended literally with no automatic separator; empty input preserves prefix."},check:async(api,fn)=>{assert.equal(api.encode({x:1},'base?'),'base?x=1');assert.equal(api.encode({},'?'),'?');}},
  { ...{"id": "qss-C06", "goalId": "qss-decode", "entryId": "typed-values", "scenario": "Decoded true/false literals become booleans and finite numeric text including zero and decimal becomes numbers.", "expected": "Decoded true/false literals become booleans and finite numeric text including zero and decimal becomes numbers."},check:async(api,fn)=>{assert.deepEqual(api.decode('a=true&b=false&c=0&d=2.5'),{a:true,b:false,c:0,d:2.5});}},
  { ...{"id": "qss-C07", "goalId": "qss-decode", "entryId": "repeated-keys", "scenario": "Repeated keys accumulate decoded values in encounter order.", "expected": "Repeated keys accumulate decoded values in encounter order."},check:async(api,fn)=>{assert.deepEqual(api.decode('x=1&x=two&x=false'),{x:[1,'two',false]});}},
  { ...{"id": "qss-C08", "goalId": "qss-decode", "entryId": "empty-values", "scenario": "Bare keys and empty assignments decode to empty string; empty query produces {}.", "expected": "Bare keys and empty assignments decode to empty string; empty query produces {}."},check:async(api,fn)=>{assert.deepEqual(api.decode('a&b='),{a:'',b:''});assert.deepEqual(api.decode(''),{});}},
  { ...{"id": "qss-C09", "goalId": "qss-decode", "entryId": "uri-values", "scenario": "Percent-encoded values decode to text; plus remains a literal plus.", "expected": "Percent-encoded values decode to text; plus remains a literal plus."},check:async(api,fn)=>{assert.deepEqual(api.decode('x=caf%C3%A9%20tea&y=a+b'),{x:'café tea',y:'a+b'});}},
  { ...{"id": "qss-C10", "goalId": "qss-decode", "entryId": "bad-escape", "scenario": "Malformed percent encoding throws URIError.", "expected": "Malformed percent encoding throws URIError."},check:async(api,fn)=>{assert.throws(()=>api.decode('x=%ZZ'),URIError);}},
];
if (process.argv[1] && resolve(process.argv[1]) === resolve(new URL(import.meta.url).pathname)) console.log(JSON.stringify(await run(process.argv[2] || '.'),null,2));
