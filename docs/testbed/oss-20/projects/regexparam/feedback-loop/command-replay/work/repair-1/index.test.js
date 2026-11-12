import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parse,inject} from './index.js';
test('scoped behavior',()=>{
let p=parse('/users/:id/:file?.mp4'); assert.deepEqual(p.keys,['id','file']); assert.ok(p.pattern.test('/users/12/a.mp4')); assert.ok(p.pattern.test('/users/12')); assert.ok(!p.pattern.test('/users/12/a.txt')); assert.ok(parse('/foo',true).pattern.test('/foo/bar')); assert.ok(!parse('/foo',true).pattern.test('/foobar')); assert.equal(inject('/a/:id/:opt?/*/',{id:'x','*':'y/z'}),'/a/x/y/z/'); let re=/a/; assert.equal(parse(re).pattern,re);
});

test('injection removes missing optional and wildcard segments without adding a slash',()=>{
  assert.equal(inject('/a/:id/:opt?', {}), '/a/:id');
  assert.equal(inject('/a/:id/*', {}), '/a/:id');
  assert.equal(inject('/a/:id/:opt?/*/', {}), '/a/:id/');
  assert.equal(inject('/a/:id/:opt?.json/end', {}), '/a/:id/end');
});
