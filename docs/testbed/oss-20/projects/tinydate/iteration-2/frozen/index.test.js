import {test} from 'node:test';
import assert from 'node:assert/strict';
import tinydate from './index.js';
test('scoped behavior',()=>{
let d=new Date(2024,0,2,3,4,5,6); assert.equal(tinydate('{YYYY}-{MM}-{DD} {HH}:{mm}:{ss}.{fff} {YY}')(d),'2024-01-02 03:04:05.006 24'); assert.equal(tinydate('{YYYY}/{X}',{YYYY:()=>1,X:x=>x.getDate()})(d),'1/2'); assert.throws(()=>tinydate('{bad}')(d),TypeError);
});
