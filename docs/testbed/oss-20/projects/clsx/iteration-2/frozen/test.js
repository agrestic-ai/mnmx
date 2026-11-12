import clsx, {clsx as named} from './index.js'; import assert from 'node:assert/strict';
assert.equal(clsx,named); const input=['a',[0,'b',{c:1,d:0}],2,-3]; assert.equal(clsx(input, false, null, ()=>{}, ' a '),'a b c 2 -3  a '); assert.deepEqual(input,['a',[0,'b',{c:1,d:0}],2,-3]); assert.equal(clsx(), ''); assert.equal(clsx('a','a'),'a a');
