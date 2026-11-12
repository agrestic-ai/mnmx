import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {openQueue} from './index.mjs';
const dir=mkdtempSync(join(tmpdir(),'queue-')); const file=join(dir,'queue.json');
try {
 let q=openQueue({file,retryDelay:2,leaseMs:3,maxAttempts:2}); const payload={v:[1]}; q.enqueue({id:'a',payload}); payload.v.push(2); q.enqueue({id:'b',payload:{},priority:2}); q.enqueue({id:'c',payload:{},priority:2});
 let b=q.claim(0); assert.equal(b.id,'b'); assert.equal(q.ack('b',b.token,{x:1}),true); assert.equal(q.enqueue({id:'b',payload:null}),false);
 let c=q.claim(0); assert.equal(c.id,'c'); q=openQueue({file,retryDelay:2,leaseMs:3,maxAttempts:2}); assert.equal(q.claim(3).id,'a'); assert.equal(q.ack('c',c.token,null),false); assert.equal(q.claim(4),null); const c2=q.claim(5); assert.equal(c2.id,'c'); assert.notEqual(c.token,c2.token); assert.equal(q.fail('c',c2.token,5),true); assert.equal(q.inspect('c').status,'dead');
 const a=q.inspect('a'); a.payload.v.push(9); assert.deepEqual(q.inspect('a').payload,{v:[1]}); assert.deepEqual(q.stats(),{pending:0,running:1,done:1,dead:1,cancelled:0}); q.checkpoint(); assert.deepEqual(openQueue({file}).inspect('b').result,{x:1});
} finally {rmSync(dir,{recursive:true,force:true});}
