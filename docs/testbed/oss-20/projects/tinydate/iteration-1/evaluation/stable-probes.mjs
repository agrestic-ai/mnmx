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
  { ...{"id": "tinydate-C01", "goalId": "tinydate-format", "entryId": "date-tokens", "scenario": "YYYY, YY, MM and DD render local calendar values padded to token width for modern four-digit years.", "expected": "YYYY, YY, MM and DD render local calendar values padded to token width for modern four-digit years."},check:async(api,fn)=>{assert.equal(fn('{YYYY}-{YY}-{MM}-{DD}')(new Date(2024,0,2)),'2024-24-01-02');}},
  { ...{"id": "tinydate-C02", "goalId": "tinydate-format", "entryId": "time-tokens", "scenario": "HH mm ss use local 24-hour values and fff uses three-digit milliseconds.", "expected": "HH mm ss use local 24-hour values and fff uses three-digit milliseconds."},check:async(api,fn)=>{assert.equal(fn('{HH}:{mm}:{ss}.{fff}')(new Date(2024,0,2,3,4,5,6)),'03:04:05.006');}},
  { ...{"id": "tinydate-C03", "goalId": "tinydate-format", "entryId": "literal-text", "scenario": "Literal text and unbraced token names remain unchanged, including empty templates.", "expected": "Literal text and unbraced token names remain unchanged, including empty templates."},check:async(api,fn)=>{assert.equal(fn('HH / plain')(new Date()),'HH / plain');assert.equal(fn('')(),'');}},
  { ...{"id": "tinydate-C04", "goalId": "tinydate-format", "entryId": "repeat-tokens", "scenario": "Repeated tokens all render.", "expected": "Repeated tokens all render."},check:async(api,fn)=>{assert.equal(fn('{DD}/{DD}')(new Date(2024,0,2)),'02/02');}},
  { ...{"id": "tinydate-C05", "goalId": "tinydate-format", "entryId": "reuse-renderer", "scenario": "The same renderer uses each supplied Date rather than retaining the first date.", "expected": "The same renderer uses each supplied Date rather than retaining the first date."},check:async(api,fn)=>{let r=fn('{MM}');assert.equal(r(new Date(2024,0,2)),'01');assert.equal(r(new Date(2024,10,2)),'11');}},
  { ...{"id": "tinydate-C06", "goalId": "tinydate-custom", "entryId": "custom-token", "scenario": "Custom dictionary functions receive the Date and may add tokens.", "expected": "Custom dictionary functions receive the Date and may add tokens."},check:async(api,fn)=>{let d=new Date(2024,0,2);assert.equal(fn('{DAY}',{DAY:x=>x===d?'same':'wrong'})(d),'same');}},
  { ...{"id": "tinydate-C07", "goalId": "tinydate-custom", "entryId": "override-token", "scenario": "Custom dictionary may override built-in tokens and controls its own padding.", "expected": "Custom dictionary may override built-in tokens and controls its own padding."},check:async(api,fn)=>{assert.equal(fn('{DD}',{DD:d=>d.getDate()})(new Date(2024,0,2)),'2');}},
  { ...{"id": "tinydate-C08", "goalId": "tinydate-custom", "entryId": "isolated-custom", "scenario": "Custom token override does not affect another formatter.", "expected": "Custom token override does not affect another formatter."},check:async(api,fn)=>{let a=fn('{DD}',{DD:()=>99});assert.equal(a(new Date()),'99');assert.equal(fn('{DD}')(new Date(2024,0,2)),'02');}},
  { ...{"id": "tinydate-C09", "goalId": "tinydate-format", "entryId": "unknown-token", "scenario": "A recognized braced token absent from built-ins and custom dictionary throws TypeError when rendering.", "expected": "A recognized braced token absent from built-ins and custom dictionary throws TypeError when rendering."},check:async(api,fn)=>{assert.throws(()=>fn('{UNKNOWN}')(new Date()),TypeError);}},
  { ...{"id": "tinydate-C10", "goalId": "tinydate-format", "entryId": "default-now", "scenario": "Calling renderer without a date uses current local date/time.", "expected": "Calling renderer without a date uses current local date/time."},check:async(api,fn)=>{let before=new Date();let out=fn('{YYYY}-{MM}-{DD}')();let after=new Date();let expected=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;assert.ok([expected(before),expected(after)].includes(out));}},
];
if (process.argv[1] && resolve(process.argv[1]) === resolve(new URL(import.meta.url).pathname)) console.log(JSON.stringify(await run(process.argv[2] || '.'),null,2));
