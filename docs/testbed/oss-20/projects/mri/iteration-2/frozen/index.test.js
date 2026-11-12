import {test} from 'node:test';
import assert from 'node:assert/strict';
import mri from './index.js';
test('scoped behavior',()=>{
assert.deepEqual(mri(['-abc','word','--n=2','--n','3','5','--','--x']),{_:['5','--x'],a:true,b:true,c:'word',n:[2,3]}); assert.deepEqual(mri(['--no-cache','--foo']),{_:[],cache:false,foo:true}); assert.deepEqual(mri(['-n','05'],{alias:{name:'n'},string:'name'}),{_:[],name:'05',n:'05'}); assert.deepEqual(mri(['--flag','hello'],{boolean:'flag'}),{_:['hello'],flag:true}); assert.equal(mri(['--bad'],{alias:{ok:'o'},unknown:x=>x}),'--bad');
});
