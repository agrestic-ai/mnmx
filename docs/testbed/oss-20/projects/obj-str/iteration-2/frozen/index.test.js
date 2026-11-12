import {test} from 'node:test';
import assert from 'node:assert/strict';
import objstr from './index.js';
test('scoped behavior',()=>{
let o=Object.assign(Object.create({inherited:1}),{b:0, a:[], 2:true,1:true}); assert.equal(objstr(o),'1 2 a inherited'); o.a=false; assert.equal(objstr(o),'1 2 inherited'); assert.equal(objstr(null),'');
});
