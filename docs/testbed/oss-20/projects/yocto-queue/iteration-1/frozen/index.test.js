import {test} from 'node:test';
import assert from 'node:assert/strict';
import Queue from './index.js';
test('FIFO, identity, iteration, draining and reuse',()=>{const q=new Queue(), o={}; assert.equal(q.size,0); assert.equal(q.dequeue(),undefined); for(const x of [undefined,null,false,o])q.enqueue(x); assert.deepEqual([...q],[undefined,null,false,o]); assert.equal(q.peek(),undefined); const it=q.drain(); assert.equal(it.next().value,undefined); assert.equal(q.size,3); assert.deepEqual([...it],[null,false,o]); q.enqueue(1);q.clear();q.enqueue(2);assert.equal(q.dequeue(),2);assert.equal(q.size,0)});
