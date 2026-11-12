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
  { ...{"id": "obj-str-C01", "goalId": "obj-str-classes", "entryId": "include-truthy", "scenario": "Truthy object entries select their keys separated by single spaces.", "expected": "Truthy object entries select their keys separated by single spaces."},check:async(api,fn)=>{assert.equal(fn({a:true,b:1,c:'yes'}),'a b c');}},
  { ...{"id": "obj-str-C02", "goalId": "obj-str-classes", "entryId": "exclude-falsey", "scenario": "False, zero, negative zero, empty string, null, undefined and NaN entries are excluded.", "expected": "False, zero, negative zero, empty string, null, undefined and NaN entries are excluded."},check:async(api,fn)=>{assert.equal(fn({a:false,b:0,c:-0,d:'',e:null,f:undefined,g:NaN}),'');}},
  { ...{"id": "obj-str-C03", "goalId": "obj-str-classes", "entryId": "truthy-objects", "scenario": "Objects, arrays and functions are truthy; only their entry names appear.", "expected": "Objects, arrays and functions are truthy; only their entry names appear."},check:async(api,fn)=>{assert.equal(fn({a:{},b:[],c:()=>0}),'a b c');}},
  { ...{"id": "obj-str-C04", "goalId": "obj-str-classes", "entryId": "mixed-spacing", "scenario": "Falsey entries do not introduce leading, trailing or duplicate separator spaces.", "expected": "Falsey entries do not introduce leading, trailing or duplicate separator spaces."},check:async(api,fn)=>{assert.equal(fn({a:false,b:true,c:0,d:true,e:null}),'b d');}},
  { ...{"id": "obj-str-C05", "goalId": "obj-str-classes", "entryId": "empty-null", "scenario": "Empty object, null, undefined and booleans return empty string.", "expected": "Empty object, null, undefined and booleans return empty string."},check:async(api,fn)=>{for(let x of [{},null,undefined,true,false])assert.equal(fn(x),'');}},
  { ...{"id": "obj-str-C06", "goalId": "obj-str-classes", "entryId": "literal-keys", "scenario": "Class-name keys are emitted literally including hyphens, Unicode and embedded whitespace.", "expected": "Class-name keys are emitted literally including hyphens, Unicode and embedded whitespace."},check:async(api,fn)=>{assert.equal(fn({'-active':true,'café':true,'a b':true}),'-active café a b');}},
  { ...{"id": "obj-str-C07", "goalId": "obj-str-classes", "entryId": "enumeration-order", "scenario": "Integer-like keys follow JavaScript enumeration order before other insertion-ordered keys.", "expected": "Integer-like keys follow JavaScript enumeration order before other insertion-ordered keys."},check:async(api,fn)=>{assert.equal(fn({z:true,10:true,2:true,a:true}),'2 10 z a');}},
  { ...{"id": "obj-str-C08", "goalId": "obj-str-classes", "entryId": "inherited-enumerable", "scenario": "Inherited enumerable keys participate after own keys; non-enumerable and symbol keys are ignored.", "expected": "Inherited enumerable keys participate after own keys; non-enumerable and symbol keys are ignored."},check:async(api,fn)=>{let x=Object.create({parent:true});x.own=true;Object.defineProperty(x,'hidden',{value:true});x[Symbol('s')]=true;assert.equal(fn(x),'own parent');}},
  { ...{"id": "obj-str-C09", "goalId": "obj-str-classes", "entryId": "unchanged-input", "scenario": "Serialization leaves input unchanged and repeated calls reflect current truthiness.", "expected": "Serialization leaves input unchanged and repeated calls reflect current truthiness."},check:async(api,fn)=>{let x={a:true,b:false};assert.equal(fn(x),'a');assert.deepEqual(x,{a:true,b:false});x.b=true;assert.equal(fn(x),'a b');}},
];
if (process.argv[1] && resolve(process.argv[1]) === resolve(new URL(import.meta.url).pathname)) console.log(JSON.stringify(await run(process.argv[2] || '.'),null,2));
