import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
const api=await import(pathToFileURL(process.argv[2]+'/index.js'));
const checks=[];
const f=api.dequal;const a=new Map([[{a:1},new Set([{v:2},3])],[4,{z:0}]]);const b=new Map([[4,{z:-0}],[{a:1},new Set([3,{v:2}])]]);assert.equal(f(a,b),true);b.set(4,{z:1});assert.equal(f(a,b),false);checks.push('nested unordered Map and Set with unequal nested values');const x=new Uint8Array([0,255]);assert.equal(f(x,new Uint8Array([0,255])),true);assert.equal(f(x,x.buffer),false);assert.equal(f(new DataView(x.buffer),new DataView(new Uint8Array([0,254]).buffer)),false);checks.push('binary content and supported type boundaries');
console.log(JSON.stringify({status:'pass',checks},null,2));
