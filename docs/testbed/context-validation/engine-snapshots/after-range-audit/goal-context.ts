import { resolvePolicy, serializeObligation, type SerializedObligation } from "./resolve.ts";
/** Organizational intent is resolved from trusted definitions, never from record history. */
import { immutablePolicy, measureId, refSafe, type Goal, type GoalId } from './goal.ts';
import type { Actor } from './signing.ts';
import type { GoalGraph } from './graph.ts';
import { hashOf, type Hash } from './hash.ts';

export type ContextRef = { goal: GoalId; id: string };
export type ScopedPriority = { goal: GoalId; scope: GoalId };
export type PriorityGroup = { id: string; priorities: ScopedPriority[] };
export type ContextGrant = { id: string; group: ContextRef; to: { goal: GoalId; owner: Actor }; redelegate?: boolean; because: string };
export type ContextAdjustment = { group: ContextRef; using: ContextRef; priorities: ScopedPriority[]; because: string };
export type GoalContext = { parent?: GoalId; obligations?: GoalId[]; groups?: PriorityGroup[]; grants?: ContextGrant[]; adjustments?: ContextAdjustment[] };
export type PriorityIntent = ScopedPriority & { statement: string; acceptance: Goal['acceptance']; owner: Actor; target?: number; measure?: ReturnType<typeof measureId>; judge?: Goal['judge']; criteria?: Goal['criteria'] };
export type ResolvedGroup = { ref: ContextRef; owner: Actor; original: PriorityIntent[]; priorities: PriorityIntent[]; adjustments: Array<ContextAdjustment & { at: GoalId; owner: Actor }> };
export type ResolvedGoalContext = { version: 1; goal: GoalId; owner: Actor; protectedObligations: SerializedObligation[]; delegations: Array<ContextGrant & { from: GoalId; owner: Actor }>; parent?: GoalId; groups: ResolvedGroup[]; obligations: Array<{ goal: GoalId; imposedBy: GoalId }>; grants: Array<ContextGrant & { from: GoalId; owner: Actor }>; hash: Hash };
export class ContextResolutionError extends Error {
  override name = 'ContextResolutionError';
  readonly goal: GoalId; readonly rule: string; readonly group: ContextRef | undefined; readonly grant: ContextRef | undefined;
  constructor(goal: GoalId, rule: string, group?: ContextRef, grant?: ContextRef) {
    super(`${goal}: ${rule}${group ? ` (group ${group.goal}/${group.id})` : ''}`);
    this.goal = goal; this.rule = rule; this.group = group; this.grant = grant;
  }
}
const key = (r: ContextRef) => JSON.stringify([r.goal, r.id]);
const object = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
export function validateContext(goal: GoalId, value: unknown): asserts value is GoalContext | undefined {
  if (value === undefined) return;
  const fail = () => { throw new ContextResolutionError(goal, 'invalid context shape'); };
  const id = (v: unknown) => { if (typeof v !== 'string') fail(); refSafe('context reference', v as string); };
  const text = (v: unknown) => { if (typeof v !== 'string' || !v.trim()) fail(); };
  const ref = (v: unknown) => { if (!object(v)) return fail(); id(v.goal); id(v.id); };
  const priorities = (v: unknown) => { if (!Array.isArray(v) || !v.length) return fail(); for (const p of v) { if (!object(p)) return fail(); id(p.goal); id(p.scope); } };
  if (!object(value)) return fail();
  if (Object.keys(value).some(k => !['parent', 'obligations', 'groups', 'grants', 'adjustments'].includes(k))) fail();
  if (value.parent !== undefined) id(value.parent);
  for (const field of ['obligations', 'groups', 'grants', 'adjustments']) if (value[field] !== undefined && !Array.isArray(value[field])) fail();
  for (const p of (value.obligations ?? []) as unknown[]) id(p);
  for (const g of (value.groups ?? []) as unknown[]) { if (!object(g)) return fail(); id(g.id); priorities(g.priorities); }
  for (const g of (value.grants ?? []) as unknown[]) {
    if (!object(g) || !object(g.to)) return fail(); id(g.id); ref(g.group); id(g.to.goal); text(g.to.owner); text(g.because);
    if (g.redelegate !== undefined && typeof g.redelegate !== 'boolean') fail();
  }
  for (const a of (value.adjustments ?? []) as unknown[]) { if (!object(a)) return fail(); ref(a.group); ref(a.using); priorities(a.priorities); text(a.because); }
}
const cache = new WeakMap<GoalGraph, Map<GoalId, ResolvedGoalContext | undefined>>();
export function resolveContext(graph: GoalGraph, id: GoalId): ResolvedGoalContext | undefined {
  let memo = cache.get(graph); if (!memo) { memo = new Map(); cache.set(graph, memo); }
  const path: Goal[] = []; const seen = new Set<string>();
  let cursor: Goal | undefined = graph.get(id);
  while (cursor && !memo.has(cursor.id)) {
    if (seen.has(cursor.id)) throw new ContextResolutionError(id, 'context parent cycle');
    seen.add(cursor.id); path.push(cursor);
    cursor = cursor.context?.parent ? graph.get(cursor.context.parent) : undefined;
  }
  for (const g of path.reverse()) {
    const spec = g.context;
    if (!spec) { memo.set(g.id, undefined); continue; }
    const parent = spec.parent ? memo.get(spec.parent) : undefined;
    const groups: ResolvedGroup[] = (parent?.groups ?? []).map(x => ({ ...x }));
    const obligations = [...(parent?.obligations ?? [])];
    const inheritedGrants = parent?.grants ?? [];
    const fail = (rule: string, group?: ContextRef, grant?: ContextRef): never => { throw new ContextResolutionError(g.id, rule, group, grant); };
    const intent = (p: ScopedPriority): PriorityIntent => {
      const objective = graph.get(p.goal); graph.get(p.scope);
      const out: PriorityIntent = { ...p, statement: objective.statement, acceptance: objective.acceptance, owner: objective.owner };
      if (objective.target !== undefined) out.target = objective.target;
      if (objective.measure) out.measure = measureId(objective.measure);
      if (objective.judge) out.judge = objective.judge;
      if (objective.criteria) out.criteria = objective.criteria;
      return out;
    };
    const canRedelegate = (r: ContextRef) => inheritedGrants.some(x => key(x.group) === key(r) && x.to.goal === g.id && x.to.owner === g.owner && x.redelegate);
    const supports = (candidate: string, originals: string[]) => {
      const pending = [candidate], visited = new Set<string>();
      while (pending.length) { const next = pending.pop()!; if (originals.includes(next)) return true; if (visited.has(next)) continue; visited.add(next); pending.push(...graph.get(next).serves); }
      return false;
    };
    const adjusted = new Set<string>();
    for (const a of spec.adjustments ?? []) {
      const index = groups.findIndex(x => key(x.ref) === key(a.group));
      if (index < 0 || adjusted.has(key(a.group))) fail('unknown or repeated adjusted group', a.group);
      adjusted.add(key(a.group));
      const grant = inheritedGrants.find(x => x.from === a.using.goal && x.id === a.using.id);
      if (!grant || key(grant.group) !== key(a.group) || grant.to.goal !== g.id || grant.to.owner !== g.owner) fail('adjustment has no matching delegation', a.group, a.using);
      const previous = groups[index]!;
      const priorities = a.priorities.map(p => {
        if (p.scope !== g.id && !previous.priorities.some(old => old.goal === p.goal && old.scope === p.scope)) fail('adjustment widens scope', a.group);
        if (!supports(p.goal, previous.priorities.map(x => x.goal))) fail('replacement does not serve an inherited objective', a.group);
        return intent(p);
      });
      groups[index] = { ...previous, priorities, adjustments: [...previous.adjustments, { ...a, at: g.id, owner: g.owner }] };
    }
    const local = new Set<string>();
    for (const group of spec.groups ?? []) {
      if (local.has(group.id)) fail('duplicate local group'); local.add(group.id);
      if (group.priorities.some(p => p.scope !== g.id)) fail('new priorities must have local scope');
      const priorities = group.priorities.map(intent);
      groups.push({ ref: { goal: g.id, id: group.id }, owner: g.owner, original: priorities, priorities, adjustments: [] });
    }
    const entries = groups.flatMap(x => x.priorities.map(p => JSON.stringify([p.goal, p.scope])));
    if (new Set(entries).size !== entries.length) fail('duplicate effective priority');
    const policies = spec.obligations ?? [];
    if (new Set(policies).size !== policies.length) fail('duplicate context obligation');
    for (const policy of policies) { graph.get(policy); obligations.push({ goal: policy, imposedBy: g.id }); }
    const grantIds = new Set<string>();
    const grants = (spec.grants ?? []).map(grant => {
      if (grantIds.has(grant.id)) fail('duplicate grant id', grant.group); grantIds.add(grant.id);
      if (!groups.some(x => key(x.ref) === key(grant.group))) fail('grant names unknown group', grant.group);
      const recipient = graph.get(grant.to.goal);
      if (recipient.context?.parent !== g.id || recipient.owner !== grant.to.owner) fail('grant recipient must be a direct child with the named owner', grant.group);
      if (grant.group.goal !== g.id && !canRedelegate(grant.group)) fail('redelegation not authorized', grant.group);
      return { ...grant, from: g.id, owner: g.owner };
    });
    const protectedObligations = obligations.flatMap(a => resolvePolicy(graph, a.goal).obligations.map(o => ({ ...serializeObligation(o), protectedBy: [a.imposedBy] })));
    const body = { version: 1 as const, goal: g.id, owner: g.owner, protectedObligations, delegations: [...(parent?.delegations ?? []), ...grants], ...(spec.parent ? { parent: spec.parent } : {}), groups, obligations, grants };
    memo.set(g.id, immutablePolicy({ ...body, hash: hashOf(body) }));
  }
  return memo.get(id);
}
/** Signed context snapshots are self-contained JSON, including their intent and provenance. */
export function validContextSnapshot(value: unknown): value is ResolvedGoalContext {
  const text = (v: unknown): v is string => typeof v === 'string' && !!v.trim();
  const id = (v: unknown): boolean => { if (!text(v)) return false; refSafe('context reference', v); return true; };
  const ids = (v: unknown): boolean => Array.isArray(v) && v.every(id);
  const ref = (v: unknown): boolean => object(v) && id(v.goal) && id(v.id);
  const intent = (p: unknown): boolean => object(p) && id(p.goal) && id(p.scope) && text(p.statement) && text(p.owner) &&
    object(p.acceptance) && Object.values(p.acceptance).every(x => typeof x === 'string') &&
    (p.target === undefined || (typeof p.target === 'number' && Number.isFinite(p.target))) &&
    (p.measure === undefined || (object(p.measure) && text(p.measure.from) && typeof p.measure.version === 'number' && Number.isFinite(p.measure.version) && (p.measure.unit === undefined || text(p.measure.unit)))) &&
    (p.judge === undefined || (object(p.judge) && p.judge.kind === 'agent' && text(p.judge.id) && text(p.judge.model) && text(p.judge.prompt))) &&
    (p.criteria === undefined || (object(p.criteria) && text(p.criteria.prompt) && object(p.criteria.scale) && Object.values(p.criteria.scale).every(x => typeof x === 'string')));
  try {
    if (!object(value) || value.version !== 1 || !id(value.goal) || !text(value.owner) ||
        (value.parent !== undefined && !id(value.parent)) || !Array.isArray(value.protectedObligations) ||
        !Array.isArray(value.delegations) || !Array.isArray(value.groups) || !Array.isArray(value.grants) ||
        !Array.isArray(value.obligations) || typeof value.hash !== 'string') return false;
    for (const group of value.groups) {
      if (!object(group) || !ref(group.ref) || !text(group.owner) || !Array.isArray(group.original) || !group.original.length ||
          !group.original.every(intent) || !Array.isArray(group.priorities) || !group.priorities.length || !group.priorities.every(intent) || !Array.isArray(group.adjustments)) return false;
      validateContext(value.goal as string, { adjustments: group.adjustments });
      if (!group.adjustments.every(a => object(a) && id(a.at) && text(a.owner))) return false;
    }
    for (const grants of [value.grants, value.delegations]) {
      validateContext(value.goal as string, { grants });
      if (!grants.every(g => object(g) && id(g.from) && text(g.owner))) return false;
    }
    if (!value.obligations.every(o => object(o) && id(o.goal) && id(o.imposedBy))) return false;
    for (const o of value.protectedObligations) {
      if (!object(o) || !text(o.measure) || !id(o.imposedBy) || !id(o.boundBy) || !ids(o.tightenedBy) ||
          !ids(o.protectedBy) || !(o.protectedBy as unknown[]).length || typeof o.open !== 'boolean' || !object(o.bound) ||
          (o.delegatedBy !== undefined && !id(o.delegatedBy))) return false;
      const b = o.bound;
      if (b.open !== undefined && typeof b.open !== 'boolean') return false;
      if (o.kind === 'quantity') {
        if (![b.min, b.max].every(n => n === undefined || (typeof n === 'number' && Number.isFinite(n))) ||
            (b.min === undefined && b.max === undefined) || 'choice' in b ||
            (typeof b.min === 'number' && typeof b.max === 'number' && b.min > b.max)) return false;
      } else if (o.kind === 'check') {
        if (!('choice' in b) || 'min' in b || 'max' in b) return false;
      } else if (o.kind === 'approval') {
        if ('min' in b || 'max' in b || 'choice' in b) return false;
      } else return false;
    }
    const { hash, ...body } = value;
    return hashOf(body) === hash;
  } catch { return false; }
}
