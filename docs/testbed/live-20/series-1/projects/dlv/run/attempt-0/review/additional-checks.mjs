import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
const api=await import(pathToFileURL(process.argv[2]+'/index.js'));
const checks=[];
const f=api.default;const p=Object.freeze(['a',0,'b']);const obj={a:[{b:0}]};assert.equal(f(obj,p,99),0);assert.deepEqual(p,['a',0,'b']);checks.push('frozen numeric path and zero terminal');const root={a:false,b:'abc'};assert.equal(f(root,'b.length'),3);assert.equal(f(root,'a.nope','fallback'),'fallback');checks.push('defined primitive intermediates use normal JS lookup');
console.log(JSON.stringify({status:'pass',checks},null,2));
