import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
const api=await import(pathToFileURL(process.argv[2]+'/index.js'));
const checks=[];
const e=api.default(); let calls=[]; const b=()=>calls.push('b'); e.on('x',()=>{calls.push('a');e.all.clear()});e.on('x',b);e.emit('x');assert.deepEqual(calls,['a','b']); e.emit('x');assert.equal(calls.length,2); checks.push('clear during dispatch preserves typed snapshot'); const map=new Map([['z',[b]]]);const f=api.default(map);f.emit('z');assert.equal(calls.at(-1),'b');checks.push('supplied prepopulated map dispatches');
console.log(JSON.stringify({status:'pass',checks},null,2));
