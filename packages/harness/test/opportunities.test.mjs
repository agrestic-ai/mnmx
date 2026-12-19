import {test} from 'node:test'
import assert from 'node:assert/strict'
import {planOpportunities, reserveOpportunity, settleOpportunity, reviewPredictions, pursueOpportunity} from '../src/harness.mjs'

const asOf='2026-12-12T08:00:00Z', later='2026-12-13T08:00:00Z'
const resources={minutes:{limit:60,protected:10,price:0.1},cents:{limit:200,spent:50,reserved:50}}
const action={project:'choir',goal:'attendance',action:'review'}
const o={...action,id:'a',subject:'week-2',experiment:'attendance',check:'Independent count',stop:'One session',
  cost:{minutes:40,cents:100},probability:0.5,benefit:10}
const req={asOf,resources,grants:[action],opportunities:[o]}
const state={resources,reservations:[]}

test('compare net benefit with waiting even when only one option fits',()=>{
  const better={...o,id:'b',learning:4,avoidedLoss:2,harm:1}
  const result=planOpportunities({...req,opportunities:[o,better,{...o,id:'c',benefit:100,action:'publish'}]})
  assert.equal(result.choice.id,'b')
  assert.deepEqual(result.options[0].reasons,['outside authority'])
  assert.equal(planOpportunities({...req,waitValue:1}).choice,null)
  for(const cost of [{minutes:51},{cents:101},{calls:1}])
    assert.equal(planOpportunities({...req,opportunities:[{...o,cost}]}).choice,null)
  assert.throws(()=>planOpportunities({...req,opportunities:[o,o]}),/Duplicate/)
  for(const cost of [{minutes:-1},{minutes:Infinity},{minutes:1.5}])
    assert.throws(()=>planOpportunities({...req,opportunities:[{...o,cost}]}))
})

test('question wording and goal changes do not reopen a parked experiment',()=>{
  const history=[{...o,at:asOf,disposition:'unchanged',revisitAt:later}]
  const option={...o,goal:'participation',id:'rephrased'}
  const review=planOpportunities({...req,grants:[option],history,opportunities:[option]})
  assert.equal(review.choice,null)
  assert.equal(review.nextReview,later)
  assert.equal(planOpportunities({...req,history,asOf:later}).choice.id,'a')
  assert.ok(planOpportunities({...req,history,opportunities:[{...o,subject:'week-3'}]}).choice)
  assert.equal(planOpportunities({...req,opportunities:[{...o,expiresAt:asOf}]}).choice,null)
})

test('reservation honors in-flight work from the host and the shared ledger together',()=>{
  const pending = {...o,subject:'branch-2',id:'b',cost:{minutes:1}}
  const first = reserveOpportunity(state,req,'active').state
  const request = {...req,pending:[pending],opportunities:[{...o,cost:{minutes:1}},pending]}
  const blocked = reserveOpportunity(first,request,'other')
  assert.equal(blocked.state,first)
  assert.equal(blocked.plan.choice,null)
  assert.deepEqual(blocked.plan.options.map(option=>option.reasons),[['in flight'],['in flight']])
  assert.equal(reserveOpportunity(first,{...request,pending:[]},'available').plan.choice.id,'b')
})

test('settle once, charge actuals, retain uncertainty across restarts and never oversubscribe',()=>{
  const first=reserveOpportunity(state,req,'turn1').state
  const resumed=JSON.parse(JSON.stringify(first))
  assert.equal(reserveOpportunity(resumed,req,'turn2').plan.choice,null)
  assert.throws(()=>reserveOpportunity(first,req,'turn1'),/already used/)
  assert.throws(()=>settleOpportunity(first,'turn1',{minutes:0}),/every/)
  const actual={minutes:55,cents:0}
  const final=settleOpportunity(first,'turn1',actual)
  assert.equal(final.resources.minutes.spent,55)
  assert.equal(final.resources.cents.reserved,50)
  assert.equal(settleOpportunity(final,'turn1',actual),final)
  assert.throws(()=>settleOpportunity(final,'turn1',{...actual,minutes:54}),/Conflicting/)
  assert.equal(reserveOpportunity(final,req,'turn3').plan.available.minutes,0)
  assert.equal(state.resources.minutes.reserved,undefined)
})

test('distinguish an overdue prediction from a measured failure and reject crossed cohorts',()=>{
  const {reservations}=reserveOpportunity(state,{...req,opportunities:[{...o,observeBy:later}]},'one').state
  const result={...o,reservation:'one',evidence:'register',at:later,success:false}
  assert.equal(reviewPredictions(reservations,[result],asOf).rows[0].outcome,'pending')
  assert.equal(reviewPredictions(reservations,[],later).rows[0].outcome,'overdue')
  assert.equal(reviewPredictions(reservations,[result],later).meanSquaredError,0.25)
  assert.throws(()=>reviewPredictions(reservations,[{...result,subject:'other'}],later),/match/)
})

test('a host wake persists before execution, charges failed checks, and never repeats an uncertain action',async()=>{
  let ledger=structuredClone(state), runs=0
  const host={id:'wake',discover:async()=>req,transact:f=>{
    const update=f(structuredClone(ledger))
    ledger=structuredClone(update.state)
    return update.result
  },execute:async()=>{
    runs++
    assert.equal(ledger.resources.minutes.reserved,40)
    return {actual:{minutes:2,cents:0}}
  },verify:async()=>({verdict:'fail',evidence:'no participants'})}
  assert.equal((await pursueOpportunity(host)).reservation.review.verdict,'fail')
  assert.equal((await pursueOpportunity(host)).status,'settled')
  assert.equal(ledger.resources.minutes.spent,2)
  assert.equal(runs,1)
  const interrupted={...host,id:'next',execute:async()=>{throw Error('interrupted')}}
  await assert.rejects(pursueOpportunity(interrupted),/interrupted/)
  assert.equal((await pursueOpportunity(interrupted)).status,'reconcile')
  assert.equal((await pursueOpportunity({...host,id:'another'})).status,'wait')
  assert.equal(runs,1)
})
