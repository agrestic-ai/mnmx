import { test } from 'node:test';
import assert from 'node:assert/strict';
import { flattie } from './index.js';
test('nested arrays, separators, and empty prefix',()=>{const x={a:[1,{b:2}], '':{c:3}}; assert.deepEqual(flattie(x),{'a.0':1,'a.1.b':2,c:3}); assert.deepEqual(flattie(x,'/'),{'a/0':1,'a/1/b':2,c:3}); assert.deepEqual(flattie(x,''),flattie(x)); assert.deepEqual(flattie([1,[2]]),{'0':1,'1.0':2});});
test('nulls, holes, leaves, empty containers and no mutation',()=>{const f=()=>{}, a=[,null,undefined,0,false,'',NaN,f,{},[]]; const x={a}; const out=flattie(x); assert.deepEqual(out,{'a.3':0,'a.4':false,'a.5':'','a.6':NaN,'a.7':f}); const kept=flattie(x,'.',true); assert.ok(Object.hasOwn(kept,'a.0')); assert.equal(kept['a.0'],undefined); assert.equal(kept['a.1'],null); assert.ok(Object.hasOwn(kept,'a.2')); assert.equal(0 in a,false); assert.notEqual(flattie(x),out);});
test('nonobject roots and empty containers',()=>{for(const x of [null,undefined,1,'a',()=>{}]) assert.deepEqual(flattie(x),{}); assert.deepEqual(flattie({x:{},y:[]}),{}); assert.deepEqual(flattie({'':1}),{'':1});});
