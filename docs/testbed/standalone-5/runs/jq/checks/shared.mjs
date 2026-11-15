import {spawnSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
export async function run(split,candidate){
 const cases=JSON.parse(readFileSync(new URL(`./${split}-data.json`,import.meta.url)));
 const rows=cases.map(c=>{try{
  const args=[join(candidate,'index.mjs'),'-c',...c.flags,c.expr];
  const r=spawnSync(process.execPath,args,{input:c.input,encoding:'utf8',timeout:10000,maxBuffer:2*1024*1024});
  if(r.error)throw r.error;
  if(c.mode==='error'){assert.notEqual(r.status,0);assert.ok(r.stderr.trim());}
  else if(c.mode.startsWith('exit')){assert.equal(r.status,Number(c.mode.slice(4)));assert.equal(r.stdout,c.want);}
  else {assert.equal(r.status,0,r.stderr);if(c.mode==='raw')assert.equal(r.stdout,c.want);else{const values=r.stdout.trim()?r.stdout.trim().split('\n').map(s=>JSON.parse(s)):[];assert.deepEqual(values,c.mode==='stream'?c.want:[c.want]);}}
  return {id:c.id,goalId:c.goalId,entryId:c.entryId,status:'pass',detail:'Executed CLI assertion'};
 }catch(e){return {id:c.id,goalId:c.goalId,entryId:c.entryId,status:'fail',detail:String(e.message).slice(0,2000)};}});
 console.log(JSON.stringify(rows));
}
