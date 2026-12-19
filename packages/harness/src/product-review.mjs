// Advisory. The host owns isolation, authorization, the clock and durable leases.
function text(value) {
  if (typeof value !== 'string' || !value.trim()) throw Error('Expected nonempty text')
  return value.trim()
}
function time(value) {
  const t=Date.parse(text(value))
  if (!/(Z|[+-]\d\d:\d\d)$/.test(value) || !Number.isFinite(t)) throw Error('Expected a zoned timestamp')
  return t
}
function amount(value) {
  if (!Number.isFinite(value) || value<0) throw Error('Expected a nonnegative quantity')
  return value
}
function unique(ids) {
  const keys=new Set(ids.map(text))
  if (keys.size!==ids.length) throw Error('Duplicate identity')
  return keys
}

// Only user-visible data crosses this boundary. Never spread the source objects.
export function productExperience({task,version,steps}) {
  if (!Array.isArray(steps) || !steps.length) throw Error('Missing product interaction')
  return {task:text(task),version:text(version),
    steps:steps.map(({action,result},i)=>({step:i+1,action:text(action),result:text(result)}))}
}

// Bind the first impression to an actual step, before joining the owner's context.
export function productFinding(experience,{step,expected,impact,status}) {
  const packet=productExperience(experience)
  if (!Number.isSafeInteger(step) || !packet.steps[step-1]) throw Error('Unknown step')
  if (!['blocked','friction','clear','unknown'].includes(status)) throw Error('Unknown status')
  return {task:packet.task,version:packet.version,...packet.steps[step-1],
    expected:text(expected),impact:text(impact),status}
}

// Compare like units only, retaining the denominator for incomplete metering.
// Each receipt is one attempt. A failed or held attempt can still consume resources.
export function reviewEffort({projects,since,asOf,receipts}) {
  const from=time(since), end=time(asOf)
  if (from>=end) throw Error('Invalid window')
  const keys=unique(projects)
  unique(receipts.map(r=>r.id))
  const units=new Set()
  const group=()=>({attempts:0,results:new Map(),usage:new Map()})
  const total=group()
  const rows=new Map([...keys].map(key=>[key,{...group(),topics:new Map(),routes:new Map()}]))
  function add(row,{result,usage={}}) {
    row.attempts++
    row.results.set(text(result),(row.results.get(text(result))??0)+1)
    if (!usage || typeof usage!=='object' || Array.isArray(usage)) throw Error('Invalid usage')
    for (const [unit,value] of Object.entries(usage)) {
      if (text(unit)!==unit) throw Error('Invalid unit')
      units.add(unit)
      const count=row.usage.get(unit)??{measured:0,total:0}
      count.total=amount(count.total+amount(value))
      count.measured++
      row.usage.set(unit,count)
    }
  }
  for (const r of receipts) {
    const at=time(r.at)
    if (at<=from || at>end) continue
    const row=rows.get(r.project)
    if (!row) throw Error('Unknown project')
    add(total,r)
    add(row,r)
    for (const field of ['topic','route']) {
      const groups=row[field+'s'], key=r[field]==null ? null : text(r[field])
      if (!groups.has(key)) groups.set(key,group())
      add(groups.get(key),r)
    }
  }
  function summary(row) {
    return {attempts:row.attempts,results:Object.fromEntries(row.results),
      usage:Object.fromEntries([...units].map(u=>[u,row.usage.get(u)??{measured:0,total:null}]))}
  }
  const groups=map=>[...map].map(([name,row])=>({name,...summary(row)}))
    .sort((a,b)=>b.attempts-a.attempts)
  return {since,asOf,...summary(total),projects:Object.fromEntries([...rows].map(([key,row])=>
    [key,{...summary(row),topics:groups(row.topics),routes:groups(row.routes)}]))}
}

// A host can run independent kinds of review on different clocks. A trigger can
// advance one review, but cannot bypass retry spacing, capacity or an active lease.
export function planReviews({asOf,jobs,slots,budget}) {
  const now=time(asOf), hour=3600000
  if (!Number.isSafeInteger(slots) || slots<0) throw Error('Invalid capacity')
  amount(budget)
  unique(jobs.map(r=>r.id))
  const due=[],running=[],selected=[]
  for (const job of jobs) {
    const {id,everyHours,retryHours,cost}=job
    if (!amount(everyHours) || !amount(retryHours)) throw Error('Invalid frequency')
    amount(cost)
    if (job.leasedUntil!=null && time(job.leasedUntil)>now) {
      running.push(id)
      continue
    }
    const last=job.completedAt==null ? -Infinity : time(job.completedAt)
    const attempt=job.attemptedAt==null ? last : Math.max(last,time(job.attemptedAt))
    const trigger=job.changedAt==null ? -Infinity : time(job.changedAt)
    const next=Math.max(attempt+retryHours*hour,
      Math.min(last+everyHours*hour,trigger>last ? trigger : Infinity))
    if (next<=now) due.push({id,cost,next,attempt})
  }
  // A repeatedly failing check must yield to products that have never been tried.
  due.sort((a,b)=>a.attempt-b.attempt || a.next-b.next || a.id.localeCompare(b.id))
  for (const row of due) {
    if (selected.length+running.length>=slots) break
    if (row.cost<=budget) {
      selected.push(row.id)
      budget-=row.cost
    }
  }
  return {running,due:due.map(r=>r.id),selected,remaining:budget}
}
