import assert from 'node:assert/strict';
import {test} from 'node:test';
import {compile} from './evaluator.mjs';

test('reviewers supply chart data and cannot choose executable code, files or targets', () => {
  const chart = {diagram:'flowchart LR\nA --> B',label:'A'};
  assert.ok(compile({control:chart,sample:chart}).includes(JSON.stringify(chart)));
  for (const invalid of [{...chart,command:['node']}, {...chart, diagram:'x'.repeat(8193)},
    {diagram:'x',labels:['same','same']}, {...chart, label:{file:'some-file'}}]) {
    assert.throws(()=>compile({control:invalid,sample:invalid}));
  }
  assert.throws(()=>compile({control:chart,sample:{diagram:'x',labels:['A','B']}}));
  assert.throws(()=>compile({control:chart,sample:chart,reference:'some-file'}));
});
