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
  { ...{"id": "templite-C01", "goalId": "templite-render", "entryId": "object-placeholder", "scenario": "Simple object placeholder interpolation preserves surrounding literal text.", "expected": "Simple object placeholder interpolation preserves surrounding literal text."},check:async(api,fn)=>{assert.equal(fn('Hi {{name}}!',{name:'Ada'}),'Hi Ada!');}},
  { ...{"id": "templite-C02", "goalId": "templite-render", "entryId": "array-placeholder", "scenario": "Array indices can supply placeholder values.", "expected": "Array indices can supply placeholder values."},check:async(api,fn)=>{assert.equal(fn('{{0}} {{1}}',['hi','there']),'hi there');}},
  { ...{"id": "templite-C03", "goalId": "templite-render", "entryId": "nested-path", "scenario": "Dot paths traverse nested objects and arrays.", "expected": "Dot paths traverse nested objects and arrays."},check:async(api,fn)=>{assert.equal(fn('{{a.0.b}}',{a:[{b:'yes'}]}),'yes');}},
  { ...{"id": "templite-C04", "goalId": "templite-render", "entryId": "trimmed-path", "scenario": "Whitespace surrounding path text is ignored.", "expected": "Whitespace surrounding path text is ignored."},check:async(api,fn)=>{assert.equal(fn('{{ a.b }}',{a:{b:7}}),'7');}},
  { ...{"id": "templite-C05", "goalId": "templite-render", "entryId": "missing-null", "scenario": "Unresolved paths and null/undefined values produce empty text.", "expected": "Unresolved paths and null/undefined values produce empty text."},check:async(api,fn)=>{assert.equal(fn('{{x}}/{{a.b}}/{{nil}}/{{u}}',{nil:null,u:undefined}),'///');}},
  { ...{"id": "templite-C06", "goalId": "templite-render", "entryId": "falsey-values", "scenario": "Resolved zero and false interpolate as their string values.", "expected": "Resolved zero and false interpolate as their string values."},check:async(api,fn)=>{assert.equal(fn('{{zero}}/{{no}}/{{empty}}',{zero:0,no:false,empty:''}),'0/false/');}},
  { ...{"id": "templite-C07", "goalId": "templite-render", "entryId": "repeat-placeholder", "scenario": "Every repeated placeholder is replaced.", "expected": "Every repeated placeholder is replaced."},check:async(api,fn)=>{assert.equal(fn('{{x}}{{x}}{{x}}',{x:'é'}),'ééé');}},
  { ...{"id": "templite-C08", "goalId": "templite-render", "entryId": "literal-multiline", "scenario": "Literal newlines and unmatched single braces are preserved.", "expected": "Literal newlines and unmatched single braces are preserved."},check:async(api,fn)=>{assert.equal(fn('a\n{{x}}\n{y}',{x:'b'}),'a\nb\n{y}');}},
  { ...{"id": "templite-C09", "goalId": "templite-render", "entryId": "no-html-escape", "scenario": "Interpolation performs ordinary string conversion without HTML escaping.", "expected": "Interpolation performs ordinary string conversion without HTML escaping."},check:async(api,fn)=>{assert.equal(fn('{{x}}',{x:'<b>&</b>'}),'<b>&</b>');}},
  { ...{"id": "templite-C10", "goalId": "templite-render", "entryId": "immutable-input", "scenario": "Rendering leaves data and template unchanged; empty or placeholder-free strings remain unchanged.", "expected": "Rendering leaves data and template unchanged; empty or placeholder-free strings remain unchanged."},check:async(api,fn)=>{let data={a:{b:2}};let template='{{a.b}}';assert.equal(fn(template,data),'2');assert.deepEqual(data,{a:{b:2}});assert.equal(template,'{{a.b}}');assert.equal(fn('',data),'');assert.equal(fn('plain',data),'plain');}},
];
if (process.argv[1] && resolve(process.argv[1]) === resolve(new URL(import.meta.url).pathname)) console.log(JSON.stringify(await run(process.argv[2] || '.'),null,2));
