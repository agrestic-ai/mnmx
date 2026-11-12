import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
const api=await import(pathToFileURL(process.argv[2]+'/index.js'));
const checks=[];
const f=api.dset;const o={};assert.equal(f(o,['rows',0,'cells',1],false),undefined);assert.deepEqual(o,{rows:[{cells:[,false]}]});checks.push('alternating numeric and object path containers');for(const bad of ['__proto__','constructor','prototype']){const a={safe:{value:1}};f(a,['safe',bad,'polluted'],1);assert.deepEqual(a,{safe:{value:1}});assert.equal({}.polluted,undefined)}checks.push('unsafe middle segments abort without mutating existing containers');
console.log(JSON.stringify({status:'pass',checks},null,2));
