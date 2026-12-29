import {existsSync} from 'node:fs'

// Advisory only. A hold is a record of effort, never evidence of integration.
// The subject identifies work across checkouts, workers and providers.
const hour = 3600000
const time = value => {
  if (typeof value !== 'string' || !/(Z|[+-]\d\d:\d\d)$/.test(value) || !Number.isFinite(Date.parse(value)))
    throw Error('Expected a zoned timestamp')
  return Date.parse(value)
}
function positive(value) {
  if (!Number.isFinite(value) || value<=0) throw Error('Invalid recovery limit')
  return value
}
function id(value) {
  if (typeof value!=='string' || !value.trim()) throw Error('Missing recovery identity')
  return value
}

export function reviewRetries({asOf, since, attempts, threshold=2, delayHours=6, maxHours=48, costLimit}) {
  const now=time(asOf), start=time(since)
  if (start>=now || !Number.isSafeInteger(positive(threshold)) || positive(delayHours)>positive(maxHours))
    throw Error('Invalid recovery window or policy')
  if (costLimit!==undefined) positive(costLimit)
  const seen=new Set(), groups=new Map()
  // Break simultaneous timestamps by input order. A later finish only clears
  // its own subject. A different revision by itself never clears a streak.
  for (const row of [...attempts].sort((a,b)=>time(a.at)-time(b.at))) {
    const at=time(row.at)
    if (at<=start || at>now) continue
    if (seen.has(id(row.id))) throw Error('Duplicate attempt')
    seen.add(row.id)
    const key=JSON.stringify([id(row.project),id(row.subject)])
    if (row.result==='resolved') {
      groups.delete(key)
      continue
    }
    if (!['failed','held','unchanged'].includes(row.result)) throw Error('Invalid attempt result')
    const item=groups.get(key)??{project:row.project,subject:row.subject,count:0,cost:0,measured:0}
    groups.set(key,item)
    item.count++
    item.latest=row.id
    item.at=row.at
    if (row.cost!=null) {
      if (!Number.isFinite(row.cost) || row.cost<0) throw Error('Invalid attempt cost')
      item.cost+=row.cost
      item.measured++
    }
    // An unsuccessful retry cannot erase an earlier recoverable result.
    if (row.candidate && row.candidate!==row.base) {
      const artifact={id:row.id,candidate:id(row.candidate)}
      if (row.checked===true) item.checked=artifact
      else item.partial=artifact
    } else if (row.baseline===true) item.baseline=row.id
    if (row.retained===true) item.worktree=row.worktree??row.id
  }
  return [...groups.values()].map(item=>{
    const expensive=costLimit!==undefined && item.cost>=costLimit
    const backoff=item.count>=threshold || expensive
    const delay=Math.min(maxHours,delayHours*2**Math.max(0,item.count-threshold))
    const until=time(item.at)+delay*hour
    const action=item.checked?'review candidate':item.partial?'repair candidate':
      item.worktree?'inspect worktree':item.baseline?'reuse baseline':'investigate failure'
    return {...item,action,expensive,cost:item.measured ? item.cost : null,
      ...(backoff ? {retryAt:new Date(until).toISOString()} : {}),defer:backoff && now<until}
  })
}

// Runs are observations from the project's own store. Do not include private
// prompts, raw error text or untrusted file paths in the work selector. It
// reduces the worktree's path to the folder name.
export function loopRetries(runs,now=Date.now()) {
  const attempts=[]
  for (const run of runs) {
    if (!run.started || !Number.isFinite(Date.parse(run.started))) continue
    for (const [index,turn] of run.turns.entries()) {
      if (!turn.item?.id || !['blocked','failed','implemented','no-action'].includes(turn.status)) continue
      const result=['blocked','failed'].includes(turn.status) ? 'held' : 'resolved'
      attempts.push({id:run.run.split('/').at(-1)+'-'+index,project:'queue',subject:turn.item.id,
        at:run.started,result,candidate:turn.candidate,base:turn.base,
        // The person may have deleted the worktree since.
        retained:!!turn.retained && existsSync(turn.worktree),worktree:turn.worktree})
    }
  }
  return reviewRetries({asOf:new Date(now).toISOString(),since:new Date(now-7*24*hour).toISOString(),attempts})
}
