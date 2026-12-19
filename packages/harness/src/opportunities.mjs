// Host supplies trusted policy, an as-of snapshot and scoped estimates. No model,
// network, project names or repository required. A recommendation confers no rights.
function name(x) {
  if (typeof x !== 'string' || !x.trim()) throw Error('Expected a nonempty identifier')
  return x
}
function quantity(x) {
  if (!Number.isSafeInteger(x) || x < 0) throw Error('Expected nonnegative integer resource units')
  return x
}
function amount(x) {
  if (!Number.isFinite(x) || x < 0) throw Error('Invalid opportunity estimate')
  return x
}
function time(x) {
  if (!/(Z|[+-]\d\d:\d\d)$/.test(name(x)) || !Number.isFinite(Date.parse(x))) throw Error('Expected zoned time')
  return Date.parse(x)
}
function entries(map) {
  if (!map || typeof map !== 'object' || Array.isArray(map)) throw Error('Expected a resource map')
  return Object.entries(map).map(([k,v])=>[name(k),quantity(v)])
}
function balance(resources) {
  return Object.fromEntries(Object.entries(resources).map(([key,r])=>{
    const remaining = quantity(r.limit)-quantity(r.spent ?? 0)-quantity(r.reserved ?? 0)-quantity(r.protected ?? 0)
    return [name(key),Math.max(0,remaining)]
  }))
}
function experiment(row) {
  return JSON.stringify([name(row.project),name(row.experiment),name(row.subject)])
}

export function planOpportunities({asOf, resources, grants, opportunities, history=[], pending=[], waitValue=0}) {
  const now=time(asOf), available=balance(resources), ids=new Set(), options=[]
  amount(waitValue)
  const prior=new Map()
  for (const event of history) {
    const key=experiment(event), at=time(event.at)
    if (at>now) continue
    const previous=prior.get(key)
    if (previous && time(previous.at)===at && previous.disposition!==event.disposition)
      throw Error('Conflicting experiment decisions')
    if (!previous || at>time(previous.at)) prior.set(key,event)
  }
  for (const o of opportunities) {
    if (ids.has(name(o.id))) throw Error('Duplicate opportunity')
    ids.add(o.id)
    name(o.goal); name(o.action); name(o.check); name(o.stop)
    const key=experiment(o), previous=prior.get(key)
    if (o.observeBy!==undefined) time(o.observeBy)
    const reasons=[]
    if (pending.some(p=>experiment(p)===key)) reasons.push('in flight')
    if (!grants.some(g=>g.project===o.project && g.goal===o.goal && g.action===o.action))
      reasons.push('outside authority')
    if (o.availableAt!==undefined && time(o.availableAt)>now) reasons.push('not due')
    if (o.expiresAt!==undefined && time(o.expiresAt)<=now) reasons.push('expired')
    if (previous && ['closed','unchanged','pending'].includes(previous.disposition) &&
        (previous.revisitAt===undefined || time(previous.revisitAt)>now)) reasons.push(previous.disposition)
    const costs=entries(o.cost)
    let cost=0
    for (const [unit,n] of costs) {
      if (!Object.hasOwn(available,unit) || n>available[unit]) reasons.push('insufficient '+unit)
      else cost+=n*amount(resources[unit].price ?? 0)
    }
    if (amount(o.probability)>1) throw Error('Invalid probability')
    const benefit=amount(o.benefit)*o.probability+amount(o.learning ?? 0)+amount(o.avoidedLoss ?? 0)
      +amount(o.sharedBenefit ?? 0)-amount(o.harm ?? 0)
    const net=benefit-cost
    if (!Number.isFinite(net)) throw Error('Estimate overflow')
    if (net<=waitValue) reasons.push('wait')
    options.push({...o,net,reasons,previous:previous?.id ?? null})
  }
  options.sort((a,b)=>b.net-a.net || a.id.localeCompare(b.id))
  const choice=options.find(o=>!o.reasons.length) ?? null
  const dates=options.flatMap(o=>[o.availableAt,prior.get(experiment(o))?.revisitAt])
    .filter(d=>d!==undefined && time(d)>now).sort((a,b)=>time(a)-time(b))
  return {asOf,available,waitValue,choice,options,nextReview:dates[0] ?? null}
}

// Apply and persist this transition inside the host's exclusive transaction.
// Retain settled ids across restarts. An uncertain attempt keeps its reservation.
export function reserveOpportunity(state, request, id) {
  name(id)
  if (state.reservations.some(r=>r.id===id)) throw Error('Reservation id already used')
  const plan=planOpportunities({...request,resources:state.resources,
    pending:[...(request.pending ?? []),...state.reservations.filter(r=>!r.actual).map(r=>r.choice)]})
  if (!plan.choice) return {state,plan}
  const reservation={id,choice:structuredClone(plan.choice),asOf:plan.asOf}
  const resources=structuredClone(state.resources)
  for (const [key,n] of entries(reservation.choice.cost)) {
    resources[key].reserved=(resources[key].reserved ?? 0)+n
  }
  return {state:{...state,resources,reservations:[...state.reservations,reservation]},plan}
}

export function settleOpportunity(state,id,actual) {
  const item=state.reservations.find(r=>r.id===name(id))
  if (!item) throw Error('Unknown reservation')
  const costs=entries(item.choice.cost)
  if (entries(actual).length!==costs.length || costs.some(([key])=>!Object.hasOwn(actual,key)))
    throw Error('Report every reserved resource')
  if (item.actual) {
    if (costs.some(([key])=>item.actual[key]!==actual[key])) throw Error('Conflicting settlement')
    return state
  }
  const resources=structuredClone(state.resources)
  for (const [key,n] of costs) {
    const r=resources[key]
    r.reserved=quantity(quantity(r.reserved)-n)
    // Retain overruns at full cost. They reduce subsequent availability.
    r.spent=quantity(quantity(r.spent ?? 0)+actual[key])
  }
  return {...state,resources,reservations:state.reservations.map(r=>r===item?{...r,actual:{...actual}}:r)}
}

// Evaluate only matured predictions with explicit evidence linked to the same run.
// The host supplies independently checked results, including negative results.
export function reviewPredictions(reservations, observations, asOf) {
  const now=time(asOf), byId=new Map()
  for (const row of observations) {
    if (time(row.at)>now) continue
    name(row.evidence)
    const key=name(row.reservation)
    if (byId.has(key)) throw Error('Duplicate prediction result')
    if (typeof row.success!=='boolean') throw Error('Expected observed success or failure')
    byId.set(key,row)
  }
  const seen=new Set()
  const rows=reservations.filter(r=>time(r.asOf)<=now).map(r=>{
    if (seen.has(name(r.id))) throw Error('Duplicate reservation')
    seen.add(r.id)
    const result=byId.get(r.id)
    if (result && (time(result.at)<time(r.asOf) || experiment(result)!==experiment(r.choice)))
      throw Error('Observation does not match reservation')
    const due=r.choice.observeBy
    return {id:r.id,project:r.choice.project,goal:r.choice.goal,experiment:r.choice.experiment,
      outcome:result ? (result.success?'met':'missed') : (due && time(due)<=now?'overdue':'pending'),
      evidence:result?.evidence ?? null,estimated:r.choice.cost,actual:r.actual ?? null,
      probability:r.choice.probability,error:result ? (Number(result.success)-r.choice.probability)**2 : null}
  })
  for (const id of byId.keys()) if (!seen.has(id)) throw Error('Unknown prediction')
  const measured=rows.filter(r=>r.error!==null)
  return {rows,measured:measured.length,meanSquaredError:measured.length?
    measured.reduce((sum,r)=>sum+r.error,0)/measured.length:null}
}

// One resumable host wake. transact commits the returned snapshot atomically
// and returns its result. The owner controls claims, checks and integration.
export async function pursueOpportunity({id, discover, transact, execute, verify}) {
  const request=await discover()
  const turn=await transact(state=>{
    const {reservations}=state
    const prior=reservations.find(r=>r.id===id)
    if (prior) return {state,result:{status:prior.actual?'settled':'reconcile',reservation:prior}}
    const reserved=reserveOpportunity(state,request,id)
    return {state:reserved.state,result:{status:reserved.plan.choice?'reserved':'wait',plan:reserved.plan}}
  })
  if (turn.status!=='reserved') return turn
  const choice=turn.plan.choice
  // A crash or unknown execution leaves an outstanding reservation. Recover by id,
  // never by rerunning the side effect. Verification does not determine cost.
  const receipt=await execute(structuredClone(choice),id)
  const review=await verify(structuredClone(choice),structuredClone(receipt),id)
  if (!['pass','fail','unknown'].includes(review.verdict)) throw Error('Invalid verification verdict')
  name(review.evidence)
  return transact(state=>{
    const next=settleOpportunity(state,id,receipt.actual)
    const item=next.reservations.find(r=>r.id===id)
    if (item.review) throw Error('Reservation already reviewed')
    item.review=structuredClone(review)
    return {state:next,result:{status:'settled',reservation:item,plan:turn.plan}}
  })
}
