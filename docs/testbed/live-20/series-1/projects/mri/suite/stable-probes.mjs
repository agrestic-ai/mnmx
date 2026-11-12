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
  { ...{"id": "mri-C01", "goalId": "mri-parse", "entryId": "empty", "scenario": "No arguments returns {_:[]}.", "expected": "No arguments returns {_:[]}."},check:async(api,fn)=>{assert.deepEqual(fn(),{_:[]});}},
  { ...{"id": "mri-C02", "goalId": "mri-parse", "entryId": "long-values", "scenario": "Long flags accept = or a following value; numeric flag values coerce but positional numeric text remains text.", "expected": "Long flags accept = or a following value; numeric flag values coerce but positional numeric text remains text."},check:async(api,fn)=>{assert.deepEqual(fn(['--count=12','--name','Ada','42']),{_:['42'],count:12,name:'Ada'});}},
  { ...{"id": "mri-C03", "goalId": "mri-parse", "entryId": "short-groups", "scenario": "In -abc followed by text, a and b are true and c gets the text.", "expected": "In -abc followed by text, a and b are true and c gets the text."},check:async(api,fn)=>{assert.deepEqual(fn(['-abc','yes']),{_:[],a:true,b:true,c:'yes'});}},
  { ...{"id": "mri-C04", "goalId": "mri-parse", "entryId": "negation", "scenario": "--no-cache sets cache false; an unvalued flag becomes true.", "expected": "--no-cache sets cache false; an unvalued flag becomes true."},check:async(api,fn)=>{assert.deepEqual(fn(['--no-cache','--verbose']),{_:[],cache:false,verbose:true});}},
  { ...{"id": "mri-C05", "goalId": "mri-parse", "entryId": "repetition", "scenario": "Repeated values accumulate into an ordered array.", "expected": "Repeated values accumulate into an ordered array."},check:async(api,fn)=>{assert.deepEqual(fn(['-x','one','-x','two']).x,['one','two']);}},
  { ...{"id": "mri-C06", "goalId": "mri-parse", "entryId": "terminator", "scenario": "-- stops option parsing and retains subsequent tokens literally in _.", "expected": "-- stops option parsing and retains subsequent tokens literally in _."},check:async(api,fn)=>{assert.deepEqual(fn(['a','--','--x','2']),{_:['a','--x','2']});}},
  { ...{"id": "mri-C07", "goalId": "mri-options", "entryId": "string-values", "scenario": "String declarations preserve numeric text and produce empty string for a valueless flag.", "expected": "String declarations preserve numeric text and produce empty string for a valueless flag."},check:async(api,fn)=>{assert.deepEqual(fn(['--code','007','--empty'],{string:['code','empty']}),{_:[],code:'007',empty:''});}},
  { ...{"id": "mri-C08", "goalId": "mri-options", "entryId": "boolean-values", "scenario": "Boolean declarations parse literal false/true and put other consumed text back into positionals.", "expected": "Boolean declarations parse literal false/true and put other consumed text back into positionals."},check:async(api,fn)=>{assert.deepEqual(fn(['--ok','false','--loud','word'],{boolean:['ok','loud']}),{_:['word'],ok:false,loud:true});}},
  { ...{"id": "mri-C09", "goalId": "mri-options", "entryId": "aliases", "scenario": "Alias values mirror their canonical key; declared string type applies through an alias.", "expected": "Alias values mirror their canonical key; declared string type applies through an alias."},check:async(api,fn)=>{assert.deepEqual(fn(['-c','007'],{alias:{code:'c'},string:'code'}),{_:[],c:'007',code:'007'});}},
  { ...{"id": "mri-C10", "goalId": "mri-options", "entryId": "defaults", "scenario": "Defaults fill absent flags and string/boolean defaults establish parsing types.", "expected": "Defaults fill absent flags and string/boolean defaults establish parsing types."},check:async(api,fn)=>{assert.deepEqual(fn(['--name','007','--ok','tail'],{default:{name:'',ok:true,count:3}}),{_:['tail'],name:'007',ok:true,count:3});}},
  { ...{"id": "mri-C11", "goalId": "mri-options", "entryId": "unknown-stop", "scenario": "With alias and unknown configured, first unknown flag invokes callback with flag spelling, returns callback result and stops.", "expected": "With alias and unknown configured, first unknown flag invokes callback with flag spelling, returns callback result and stops."},check:async(api,fn)=>{let seen=[];let out=fn(['--bad','--worse'],{alias:{help:'h'},unknown:x=>(seen.push(x),'STOP')});assert.equal(out,'STOP');assert.deepEqual(seen,['--bad']);}},
];
if (process.argv[1] && resolve(process.argv[1]) === resolve(new URL(import.meta.url).pathname)) console.log(JSON.stringify(await run(process.argv[2] || '.'),null,2));
