import {test} from 'node:test';
import assert from 'node:assert/strict';
import rosetta from './index.js';
test('scoped behavior',()=>{
let r=rosetta({en:{nested:{v:'Hi {{ user.name }} {{zero}} {{none}}'},fn:p=>p,raw:false}}); r.locale('en'); let p={user:{name:'A'},zero:0}; assert.equal(r.t('nested.v',p),'Hi A 0 '); assert.equal(r.t('fn',p),p); assert.equal(r.t('raw'),false); r.set('en',{nested:{other:'x'}}); assert.equal(r.t('nested.v'),''); r.table('en').x='yes'; assert.equal(r.t('x'),'yes'); assert.equal(r.t('missing'), '');
});
