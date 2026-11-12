import {test} from 'node:test'; import assert from 'node:assert/strict'; import dlv from './index.js';
test('paths and identity', () => {const o = {a: {'b.c': [7]}, x: {y:8}}; assert.equal(dlv(o,'x.y'),8); assert.equal(dlv(o,['a','b.c',0]),7); assert.equal(dlv(o,[]),o); assert.equal(dlv(o,'x'),o.x);});
test('default and falsy values', () => {const o = {n:null,f:false,z:0,e:'',u:undefined}; for (const k of ['n','f','z','e']) assert.equal(dlv(o,k,9),o[k]); assert.equal(dlv(o,'u',9),9); assert.equal(dlv(o,'n.x',9),9); assert.equal(dlv(null,'x',9),9); assert.throws(() => dlv(o),TypeError);});
