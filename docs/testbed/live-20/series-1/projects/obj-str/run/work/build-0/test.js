import f from './index.js'; import assert from 'node:assert/strict'; const x=Object.assign(Object.create({parent:true}),{a:1,b:0,c:[]}); assert.equal(f(x),'a c parent'); assert.equal(f(null),'');
