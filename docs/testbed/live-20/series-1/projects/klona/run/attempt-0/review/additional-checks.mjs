import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
const api=await import(pathToFileURL(process.argv[2]+'/index.js'));
const checks=[];
const f=api.klona;const a=new Array(5);a[2]={x:1};const b=f(a);assert.equal(b.length,5);assert.deepEqual(b[2],{x:1});assert.notEqual(b[2],a[2]);checks.push('sparse array length and mutable indexed values');const src=new BigInt64Array([1n,-2n]);const c=f(src);assert.equal(c.constructor,BigInt64Array);assert.deepEqual([...c],[1n,-2n]);c[0]=9n;assert.equal(src[0],1n);checks.push('BigInt typed array values and independent storage');
console.log(JSON.stringify({status:'pass',checks},null,2));
