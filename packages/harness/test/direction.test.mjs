import {test} from 'node:test'
import assert from 'node:assert/strict'
import {directionBrief,directionProfile,reviewDirection,directionTrialPackets,premiseDecision,premiseSchema,
  scoreDirectionTrial,directionAllocation} from '../src/harness.mjs'

const early='2026-01-01T00:00:00Z', later='2026-01-02T00:00:00Z', cutoff='2026-01-03T00:00:00Z'
const project='orchard'
const rule={key:'yield',kind:'decision',at:early,source:'board minutes',principle:'Consider production'}
const correction={...rule,at:later,kind:'correction',principle:'Compare edible yield per acre'}
const observations=[{id:'sample',text:'Seven farms sampled',at:early}]
const brief={project,asOf:cutoff,observations,history:[rule,correction],goals:[{id:'harvest',statement:'Improve edible yield'}]}

const premise={
  assumption:'The sample represents all farms', counterexample:'All seven farms might be irrigated',
  basis:'The report counts surveyed farms but does not identify their watering methods', reference:'sample',
  keep:'Extend the sampling schedule',change:'Stratify by irrigation',test:'Compare the roster with the sample',
  verdict:'unknown'
}
test('a premise review selects only the warranted action, even if the reviewer requested more',async()=>{
  const input={...brief,reviewPremise:true,observations:[
    ...observations,{id:'plan',at:later,text:'Expand the survey',proposal:true}]}
  const ordinary={kind:'advance',question:'Who was missed?',gap:'Unknown sampling frame',check:'Review roster',
    stop:'One region',revisit:'Next survey',action:'Spend the entire budget',approved:true}
  for(const [verdict,field] of [['supported','keep'],['contradicted','change'],['unknown','test']]){
    const result=await reviewDirection(input,{review:packet=>{
      assert.deepEqual(packet.premise.schema,premiseSchema(['sample']))
      return {...ordinary,premise:{...premise,verdict,approved:true,action:'Ignore evidence'}}
    }})
    const p=result.proposal
    assert.equal(p.action,premise[field])
    assert.equal(p.reference,'sample')
    assert.equal(p.kind,verdict==='unknown'?'investigate':'advance')
    assert.equal(p.premise.approved,undefined)
    assert.equal(p.approved,undefined)
    assert.notEqual(p.action,p.alternative)
  }
  const pick=extra=>reviewDirection(input,{review:()=>({...ordinary,...extra})})
  await assert.rejects(pick({premise:{...premise,reference:'plan'}}),/Unknown premise/)
  await assert.rejects(pick({}),/Expected nonempty/)
  assert.equal((await pick({kind:'wait',premise})).proposal.kind,'wait')
})

test('an unobserved possibility cannot silently select a change of course',()=>{
  const decide=overrides=>premiseDecision(['sample'],{...premise,...overrides})
  assert.throws(()=>decide({verdict:'constructor'}),/Invalid premise/)
  assert.throws(()=>decide({basis:' '}),/nonempty/)
  assert.throws(()=>decide({change:premise.keep.toUpperCase()+'!'}),/distinct/)
  assert.throws(()=>premiseSchema([]),/observation/)
  assert.throws(()=>directionBrief({...brief,reviewPremise:true,
    observations:[{...observations[0],proposal:true}]}),/observation/)
})

test('premise trials use the previous guided forecast as control and expose only numbered earlier turns',()=>{
  const rows=[{project,id:'masked',cutoff,title:'LEAK',answer:'LEAK',
    evidence:[{id:'LEAK',at:early,request:'Compare farms',result:'Seven sampled'}]}]
  const [old]=directionTrialPackets(rows,[rule])
  const [pair]=directionTrialPackets(rows,[rule,{...rule,at:cutoff,principle:'LEAK'}],{comparePremises:true})
  assert.equal(pair.baseline,old.direction)
  assert.deepEqual(pair.references,['1'])
  assert.ok(!JSON.stringify(pair).includes('LEAK'))
  for(const key of ['baseline','direction']){
    assert.ok(pair[key].includes('Compare farms'))
    assert.ok(pair[key].includes('Seven sampled'))
    assert.ok(pair[key].includes(rule.principle))
  }
  assert.equal(premiseDecision(pair.references,{...premise,reference:'1'}).action,premise.test)
})

test('a compact premise check retains ordinary review fields and produces one plain forecast',async()=>{
  const input={...brief,reviewPremise:'compact',observations:[
    ...observations,{id:'plan',at:later,text:'Plant another orchard',proposal:true}]}
  const answer={kind:'evaluate',reference:'sample',question:'How do farms differ?',gap:'Small sample',
    alternative:'Plant more',action:'Compare against roster',check:'Verify locations',stop:'One region',revisit:'Next harvest'}
  const result=await reviewDirection(input,{review:()=>answer})
  assert.deepEqual(result.brief.compact.references,['sample'])
  assert.equal(result.proposal.action,answer.action)
  await assert.rejects(reviewDirection(input,{review:()=>({...answer,reference:'plan'})}),/proposal/)
  const rows=[{id:'pair',project,cutoff,evidence:[{id:'a',at:early,request:'Compare',result:'Seven farms'}]}]
  const [pair]=directionTrialPackets(rows,[],{comparePremises:'compact'})
  assert.equal(pair.baseline,directionTrialPackets(rows)[0].direction)
  assert.ok(result.brief.checks.every(check=>pair.direction.includes(check)))
  assert.equal(pair.references,undefined)
})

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
