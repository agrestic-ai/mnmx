import assert from 'node:assert/strict';
const {encode,decode}=await import(process.argv[2]+'/index.js');
assert.equal(encode({'2':'second','1':'first',term:['a b','雪&'],omit:undefined,empty:[]},'path?'),'path?1=first&2=second&term=a%20b&term=%E9%9B%AA%26');
console.log('PASS qss-encode scalar-values,array-values,escaped-values,literal-prefix: property order, varied URI arrays and omissions');
assert.deepEqual(decode('v=false&v=-2.75&v=0&v=%E9%9B%AA&plus=a+b&empty&empty='),{v:[false,-2.75,0,'雪'],plus:'a+b',empty:['','']});
console.log('PASS qss-decode repeated-keys,typed-values,uri-values,empty-values: mixed repeated scalars');
assert.throws(()=>decode('value=%ED%A0%80'),URIError);
console.log('PASS qss-decode bad-escape: invalid UTF-8 surrogate');
