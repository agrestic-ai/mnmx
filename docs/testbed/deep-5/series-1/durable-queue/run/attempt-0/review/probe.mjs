import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {openQueue} from '../check/attempt-0/candidate/index.mjs';
const dir=mkdtempSync(join(tmpdir(),'review-queue-')); const file=join(dir,'q.json');
const config={file,maxAttempts:2,retryDelay:4,leaseMs:3};
try {
let q=openQueue(config); assert.equal(q.inspect('absent'),null);
const p={nested:[1]}; q.enqueue({id:'__proto__',payload:p,priority:5}); p.nested.push(9);
q.enqueue({id:'b',payload:null,priority:5}); q.enqueue({id:'c',payload:[],priority:1}); q.enqueue({id:'cancel',payload:false});
assert.equal(q.cancel('cancel'),true); assert.equal(q.cancel('cancel'),false);
let a=q.claim(0), b=q.claim(0); assert.equal(a.id,'__proto__'); assert.equal(b.id,'b'); a.payload.nested.push(10);
assert.equal(q.cancel('b'),false); assert.equal(q.fail('b','wrong',0),false);
q=openQueue(config); const result={n:[2]}; assert.equal(q.ack(a.id,a.token,result),true); result.n.push(8);
assert.equal(q.enqueue({id:a.id,payload:'overwrite'}),false); assert.deepEqual(q.inspect(a.id).payload,{nested:[1]});
let c=q.claim(3); assert.equal(c.id,'c'); assert.equal(q.inspect('b').availableAt,7); assert.equal(q.ack('b',b.token,null),false);
assert.equal(q.fail('c',c.token,3),true); assert.equal(q.claim(6),null);
q=openQueue(config); b=q.claim(7); assert.equal(b.id,'b'); assert.equal(b.attempt,2);
assert.equal(q.fail('b',b.token,7),true); assert.equal(q.inspect('b').status,'dead');
c=q.claim(7); assert.equal(c.id,'c'); assert.equal(q.claim(10),null); assert.equal(q.inspect('c').status,'dead');
const list=q.list(); list[0].result.n.push(99); list[0].payload.nested.push(99); assert.deepEqual(q.inspect(a.id).result,{n:[2]});
assert.deepEqual(q.stats(),{pending:0,running:0,done:1,dead:2,cancelled:1});
assert.equal(q.checkpoint(),undefined); q=openQueue(config); assert.deepEqual(q.list().map(r=>r.id),['__proto__','b','c','cancel']);
assert.equal(JSON.parse(readFileSync(file)).length,4);
const zero=join(dir,'zero.json'); q=openQueue({file:zero,maxAttempts:3,retryDelay:0,leaseMs:2}); q.enqueue({id:'x',payload:0});
let x=q.claim(10); q=openQueue({file:zero,maxAttempts:3,retryDelay:0,leaseMs:2}); let x2=q.claim(12); assert.equal(x2.attempt,2); assert.notEqual(x.token,x2.token); assert.equal(q.ack('x',x.token,null),false); assert.equal(q.ack('x',x2.token,true),true);
console.log('PASS queue independent lifecycle, durability/reopen, all-expiry/dead, zero-delay token, isolation, special-ID, priority/FIFO assertions');
} finally {rmSync(dir,{recursive:true,force:true});}
