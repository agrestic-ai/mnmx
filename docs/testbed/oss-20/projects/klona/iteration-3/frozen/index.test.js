import { test } from 'node:test';
import assert from 'node:assert/strict';
import { klona } from './index.js';
test('nested data and primitive identities', () => {
 const f=()=>{}, input={arr:[{x:1},null,undefined], f, n:NaN}; const out=klona(input);
 assert.deepEqual(out,input); assert.notEqual(out,input); assert.notEqual(out.arr,input.arr); assert.notEqual(out.arr[0],input.arr[0]); assert.equal(out.f,f);
 for (const v of [null,undefined,false,0,'',Symbol.for('x'),f]) assert.equal(klona(v),v);
});
test('builtins clone independently', () => {
 const key={a:1}, value={b:2}, date=new Date(42), re=/a/gi; re.lastIndex=2;
 const buffer=new Uint8Array([1,2]).buffer, typed=new Uint16Array([3,4]);
 const input={map:new Map([[key,value]]),set:new Set([key]),date,re,buffer,typed}; const out=klona(input);
 assert.deepEqual(out,input); assert.notEqual(out.date,date); assert.notEqual(out.re,re); assert.equal(out.re.lastIndex,2);
 const [[k,v]]=out.map; assert.notEqual(k,key); assert.notEqual(v,value); assert.notEqual([...out.set][0],key);
 out.typed[0]=9; new Uint8Array(out.buffer)[0]=9; assert.equal(typed[0],3); assert.equal(new Uint8Array(buffer)[0],1);
});
test('own proto key is safe',()=>{const x=JSON.parse('{"__proto__":{"polluted":true}}'); const y=klona(x); assert.equal(Object.getPrototypeOf(y),Object.prototype); assert.ok(Object.hasOwn(y,'__proto__')); assert.notEqual(y.__proto__,x.__proto__); assert.equal({}.polluted,undefined);});
