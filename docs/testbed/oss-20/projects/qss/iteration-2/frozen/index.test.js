import {test} from 'node:test';
import assert from 'node:assert/strict';
import {encode,decode} from './index.js';
test('scoped behavior',()=>{
assert.equal(encode({x:'a &',n:2,b:false,a:['é','x'],skip:undefined,z:null},'?'),'?x=a%20%26&n=2&b=false&a=%C3%A9&a=x&z=null'); assert.deepEqual(decode('x=1&x=false&y=a%20b&z&plus=a+b'),{x:[1,false],y:'a b',z:'',plus:'a+b'}); assert.throws(()=>decode('x=%zz'),URIError);
});
