import {test} from 'node:test'
import assert from 'node:assert/strict'
import {reviewRetries} from '../src/harness.mjs'
import {loopRetries} from '../src/recovery.mjs'

const asOf='2026-06-12T12:00:00Z', since='2026-06-05T12:00:00Z'
const a={id:'one',project:'kiosk',subject:'print',at:'2026-06-12T09:00:00Z',result:'held',base:'old'}
const b={...a,id:'two',at:'2026-06-12T11:00:00Z',base:'new',route:'other',result:'failed'}
const read=(attempts,policy={})=>reviewRetries({asOf,since,attempts,...policy})
test('repeated attempts survive revision and route changes without crossing project or item boundaries',()=>{
  const rows=read([b,{...b,id:'three',project:'other'},a,{...a,id:'four',subject:'review'}])
  assert.equal(rows.length,3)
  assert.deepEqual(rows.filter(r=>r.defer).map(r=>[r.project,r.subject,r.count]),[['kiosk','print',2]])
  assert.equal(rows[0].cost,null)
  assert.equal(Date.parse(rows[0].retryAt),Date.parse(b.at)+6*3600000)
  assert.equal(read([a,b],{asOf:rows[0].retryAt})[0].defer,false)
  assert.equal(read([a,b,{...b,id:'done',result:'resolved'}]).length,0)
})
test('preserve checked alternatives and baseline evidence without treating checks as delivery',()=>{
  const checked={...a,checked:true,candidate:'x'}
  const later={...b,id:'third',candidate:'new',baseline:true}
  const [row]=read([checked,{...b,candidate:'y'},later],{maxHours:8})
  assert.equal(row.action,'review candidate')
  assert.deepEqual(row.checked,{id:'one',candidate:'x'})
  assert.deepEqual(row.partial,{id:'two',candidate:'y'})
  assert.equal(row.baseline,'third')
  assert.equal(Date.parse(row.retryAt),Date.parse(b.at)+8*3600000)
  assert.equal(read([later])[0].action,'reuse baseline')
  assert.equal(read([{...b,candidate:'patch'}])[0].action,'repair candidate')
})
test('cost limits use only measured work in the review window',()=>{
  const expensive={...a,cost:100}
  assert.equal(read([expensive],{costLimit:100})[0].defer,true)
  assert.equal(read([{...a,cost:0},b])[0].measured,1)
  assert.deepEqual(read([{...a,at:since},{...b,at:'2026-07-01T00:00:00Z'}]),[])
  for (const rows of [[a,a],[{...a,cost:-1}],[{...a,result:'unknown'}],[{...a,at:'bad'}]])
    assert.throws(()=>read(rows))
  assert.throws(()=>read([a],{threshold:0}))
})
test('loop history matches exact queue items across commits, without private paths',()=>{
  const runs=[a,b].map(r=>({started:r.at,run:'/secret/run-'+r.id,
    turns:[{item:{id:'same'},status:'blocked',base:r.base,reason:'private'}]}))
  const rows=loopRetries(runs,Date.parse(asOf))
  assert.equal(rows[0].defer,true)
  assert.doesNotMatch(JSON.stringify(rows),/secret|private/)
  const worktree=import.meta.dirname
  Object.assign(runs[1].turns[0],{retained:{tracked:1,untracked:0},worktree})
  assert.equal(loopRetries(runs,Date.parse(asOf))[0].worktree,worktree)
  runs.push({run:'run-done',started:asOf,turns:[{item:{id:'same'},status:'implemented'}]})
  assert.deepEqual(loopRetries(runs,Date.parse(asOf)),[])
})
