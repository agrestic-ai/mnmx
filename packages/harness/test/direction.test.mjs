import {test} from 'node:test'
import assert from 'node:assert/strict'
import {directionBrief,directionProfile,reviewDirection,directionTrialPackets,
  scoreDirectionTrial,directionAllocation} from '../src/harness.mjs'

const early='2026-01-01T00:00:00Z', later='2026-01-02T00:00:00Z', cutoff='2026-01-03T00:00:00Z'
const project='orchard'
const rule={key:'yield',kind:'decision',at:early,source:'board minutes',principle:'Consider production'}
const correction={...rule,at:later,kind:'correction',principle:'Compare edible yield per acre'}
const observations=[{id:'sample',text:'Seven farms sampled',at:early}]
const brief={project,asOf:cutoff,observations,history:[rule,correction],goals:[{id:'harvest',statement:'Improve edible yield'}]}

test('a fresh reader sees only the artifact and a recommendation cannot grant itself authority',async()=>{
  const proposal={reference:'sample',kind:'investigate',question:'What was discarded?',gap:'Unreported waste',
    alternative:'Plant more',action:'Weigh discarded fruit',check:'Sample bins',stop:'One day',
    revisit:'Next harvest',proposedGoal:'Track usable food',grants:['spend'],approved:true}
  const result=await reviewDirection({...brief,artifact:{yield:10},secret:'hidden'},{
    read:async doc=>{assert.deepEqual(doc,{yield:10});return 'No units'},
    review:async packet=>{assert.equal(packet.independentRead,'No units');assert.equal(packet.secret,undefined)
      packet.evidence.length=0;return proposal}})
  assert.equal(result.proposal.proposedGoal,'Track usable food')
  assert.equal(result.proposal.grants,undefined)
  assert.equal(result.proposal.approved,undefined)
  await assert.rejects(reviewDirection(brief,{review:()=>({...proposal,reference:'invented'})}),/Unknown/)
  await assert.rejects(reviewDirection(brief,{review:()=>({...proposal,action:proposal.alternative})}),/distinct/)
  assert.equal(directionBrief(brief).independentRead,null)
})

test('only prior deliberate choices count and a withdrawal supersedes a rule',()=>{
  const profile=directionProfile([correction,rule,{...rule,kind:'suggestion',key:'hunch'},
    {...rule,at:cutoff,key:'future'},{...rule,project:'bakery',key:'elsewhere'}],project,cutoff)
  assert.deepEqual(profile.map(x=>x.principle),[correction.principle])
  assert.deepEqual(directionProfile([rule,{...correction,kind:'withdrawal'}],project,cutoff),[])
  assert.throws(()=>directionProfile([rule,rule],project,cutoff),/Ambiguous/)
  assert.throws(()=>directionProfile([correction,rule,rule],project,cutoff),/Ambiguous/)
})

test('paired forecasts never receive targets, post-decision material, titles or unrelated private fields',()=>{
  const row={id:'one',project,cutoff,title:'SECRET',answer:'SECRET',evidence:[
    {id:'a',request:'What happened?',at:early,result:'Four orchards improved',hidden:'SECRET'}]}
  const [pair]=directionTrialPackets([row],[rule,{...rule,key:'later',principle:'SECRET',at:cutoff}])
  assert.ok(!JSON.stringify(pair).includes('SECRET'))
  assert.ok(!pair.baseline.includes(rule.principle))
  assert.ok(pair.direction.includes(rule.principle))
  for (const key of ['baseline','direction']) assert.ok(pair[key].includes('Four orchards'))
  assert.throws(()=>directionTrialPackets([{...row,cutoff:early}]),/precede/)
  assert.throws(()=>directionTrialPackets([{...row,evidence:[
    {id:'b',at:later,result:'Five farms'},...row.evidence]}]),/chronological/)
  assert.throws(()=>directionTrialPackets([row,row]),/Duplicate/)
})

test('paired grades account for slot order, ties, regressions and missing judgments',()=>{
  const rows=[{id:'a',project,arms:{A:'baseline',B:'direction'}},
    {id:'b',project,arms:{B:'baseline',A:'direction'}},{id:'c',project:'cafe',arms:{A:'baseline',B:'direction'}}]
  const grades=rows.map(({id})=>({id,A:2,B:id==='c'?2:1,reason:'Compared actions'}))
  const report=scoreDirectionTrial(rows,grades)
  assert.equal(report.total.direction.exact,2)
  assert.equal(report.total.better,1);assert.equal(report.total.worse,1);assert.equal(report.total.tied,1)
  assert.equal(report.projects.orchard.total,2)
  assert.throws(()=>scoreDirectionTrial(rows,grades.slice(1)),/Missing/)
  assert.throws(()=>scoreDirectionTrial(rows,[...grades,grades[0]]),/Duplicate/)
})

test('soft allocations compare host costs, including an empty history and an overdue category',()=>{
  const weights={delivery:3,discovery:1}
  assert.equal(directionAllocation(weights,[]).shares[0].kind,'delivery')
  const row={kind:'delivery',id:'a',cost:2}
  assert.equal(directionAllocation(weights,[row]).shares[0].kind,'discovery')
  assert.throws(()=>directionAllocation(weights,[row,row]),/Duplicate/)
  assert.throws(()=>directionAllocation(weights,[{...row,cost:-1}]),/Invalid/)
  assert.throws(()=>directionAllocation({none:0},[]),/positive/)
})
