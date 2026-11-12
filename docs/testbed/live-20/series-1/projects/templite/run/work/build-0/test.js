import f from './index.js'; import assert from 'node:assert/strict'; assert.equal(f('Hi {{ a.0 }} {{x}} {{z}}',{a:['<b>'],x:false,z:null}),'Hi <b> false ');
