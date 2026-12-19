import {test} from 'node:test'
import assert from 'node:assert/strict'
import {planReviews,productExperience,productFinding,reviewEffort} from '../src/harness.mjs'

const since='2026-01-01T00:00:00Z', asOf='2026-01-02T00:00:00Z'
const recent='2026-01-01T23:40:00Z', tomorrow='2026-01-03T00:00:00Z'
test('user experience excludes owner context and binds a finding to a step',()=>{
  const steps=[{action:'Search',result:'No departures',goal:'omit'}]
  const first=productExperience({task:'Find a train',version:'Kiosk 3',steps,spend:8,history:['omit']})
  steps[0].result='changed'
  assert.deepEqual(first,{task:'Find a train',version:'Kiosk 3',steps:[{step:1,action:'Search',result:'No departures'}]})
  const answer={status:'friction',step:1,expected:'Next service',impact:'No way to plan',result:'invented'}
  assert.equal(productFinding(first,answer).result,'No departures')
  assert.throws(()=>productFinding(first,{...answer,step:2}),/step/)
  assert.throws(()=>productFinding(first,{...answer,status:'success'}),/status/)
  assert.throws(()=>productExperience({...first,steps:[]}))
})
test('separate clocks allow overlap, respect leases, cost, retries and change triggers',()=>{
  const job={everyHours:48,retryHours:3,cost:1}
  const jobs=[{id:'strategy',...job,cost:3},{id:'a',...job,leasedUntil:tomorrow},
    {id:'b',...job,completedAt:since,changedAt:recent},
    {id:'c',...job,completedAt:since},{id:'d',...job,attemptedAt:recent},
    {id:'e',...job},{id:'f',...job,completedAt:recent,changedAt:recent}]
  const plan=(slots,budget)=>planReviews({asOf,jobs,slots,budget})
  assert.deepEqual(plan(3,2),{running:['a'],due:['e','strategy','b'],selected:['e','b'],remaining:0})
  assert.deepEqual(plan(1,9).selected,[])
  assert.deepEqual(plan(4,0).selected,[])
  assert.deepEqual(plan(4,5).selected,['e','strategy','b'])
  assert.throws(()=>planReviews({jobs:[jobs[0],jobs[0]],asOf,slots:2,budget:10}))
  assert.throws(()=>planReviews({jobs:[{...jobs[0],cost:-1}],asOf,slots:2,budget:10}))
})
test('observed effort covers idle projects, retries and unknowns with distinct meters',()=>{
  const r={project:'station',at:recent,result:'held',route:'desk'}
  const receipts=[{...r,id:'1',usage:{minutes:5}},{...r,id:'2',topic:'maps',usage:{minutes:0,credits:10}},
    {...r,id:'3',topic:'maps',result:'released',at:asOf},{...r,id:'4',at:since},{...r,id:'5',at:tomorrow}]
  const read=rows=>reviewEffort({projects:['station','quiet'],since,asOf,receipts:rows})
  const report=read(receipts)
  assert.equal(report.attempts,3)
  assert.deepEqual(report.usage,{minutes:{measured:2,total:5},credits:{measured:1,total:10}})
  assert.deepEqual(report.projects.quiet.usage.minutes,{measured:0,total:null})
  const station=report.projects.station
  assert.equal(station.topics[0].name,'maps')
  assert.equal(station.topics[0].usage.minutes.total,0)
  assert.equal(station.topics[1].name,null)
  assert.deepEqual(station.routes[0].results,{held:2,released:1})
  assert.throws(()=>read([...receipts,receipts[0]]))
  assert.throws(()=>read([{...r,id:'1',project:'absent'}]))
  assert.throws(()=>read([{...r,id:'1',usage:{minutes:-1}}]))
})
