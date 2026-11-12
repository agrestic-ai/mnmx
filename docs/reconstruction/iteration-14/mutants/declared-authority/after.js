/** Graph resolution propagates governing obligations; serves remains a separate feedback relation. */
import { validateGoal } from './goal.js';
import { canonical, hash } from './signing.js';
export const measureIdentity = (m) => canonical([m.from, m.version, m.unit ?? '']);
export class Resolution {
    goals;
    parents = new Map();
    obligations = new Map();
    lock;
    constructor(goals) {
        goals = goals.map(g => ({ ...structuredClone({ ...g, measure: undefined }), measure: g.measure ? { ...g.measure, ...('approval' in g.measure ? { approval: typeof g.measure.approval === 'string' ? g.measure.approval : [...g.measure.approval] } : {}) } : undefined }));
        this.goals = new Map();
        for (const g of goals) {
            validateGoal(g);
            if (this.goals.has(g.id))
                throw Error(`Duplicate goal ${g.id}`);
            this.goals.set(g.id, g);
            this.parents.set(g.id, []);
        }
        for (const g of goals) {
            for (const p of g.governedBy ?? [])
                this.edge(p, g.id);
            for (const child of g.governs ?? [])
                this.edge(g.id, child);
            for (const p of g.serves ?? [])
                this.exists(p);
        }
        this.acyclic(id => this.parents.get(id), 'governs');
        this.acyclic(id => this.goals.get(id).serves ?? [], 'serves');
        for (const g of goals)
            this.rules(g.id);
        this.lock = hash(this.lockfile().workspaces);
    }
    exists(id) {
        if (!this.goals.has(id))
            throw Error(`Unknown goal ${id}`);
    }
    edge(parent, child) {
        this.exists(parent);
        this.exists(child);
        if (!this.parents.get(child).includes(parent))
            this.parents.get(child).push(parent);
    }
    acyclic(edges, kind) {
        const done = new Set();
        const visit = (id, path) => {
            if (path.includes(id))
                throw Error(`${kind} cycle: ${[...path, id].join(' -> ')}`);
            if (done.has(id))
                return;
            for (const p of edges(id))
                visit(p, [...path, id]);
            done.add(id);
        };
        for (const id of this.goals.keys())
            visit(id, []);
    }
    rules(id) {
        this.exists(id);
        if (this.obligations.has(id))
            return this.obligations.get(id);
        const rules = new Map();
        const merge = (r, descendant) => {
            const key = measureIdentity(r.measure), old = rules.get(key);
            if (!old) {
                rules.set(key, r);
                return;
            }
            const a = old.hold, b = r.hold;
            const conflict = () => {
                throw Error(`Conflicting holds: ${old.goal}, ${r.goal}`);
            };
            if ('choice' in a && 'choice' in b) {
                if (canonical(a.choice) !== canonical(b.choice)) {
                    if (!a.open || !descendant)
                        conflict();
                    rules.set(key, r);
                }
                return;
            }
            if ('required' in a && 'required' in b)
                return;
            if ('choice' in a || 'choice' in b || 'required' in a || 'required' in b)
                return conflict();
            if (false && descendant && !a.open && ((b.min !== undefined && b.min < (a.min ?? -Infinity)) || (b.max !== undefined && b.max > (a.max ?? Infinity))))
                conflict();
            const min = a.open && descendant ? b.min ?? a.min : Math.max(a.min ?? -Infinity, b.min ?? -Infinity);
            const max = a.open && descendant ? b.max ?? a.max : Math.min(a.max ?? Infinity, b.max ?? Infinity);
            if (min > max)
                conflict();
            const changed = min !== (a.min ?? -Infinity) || max !== (a.max ?? Infinity);
            rules.set(key, { ...(changed ? r : old), hold: { ...(Number.isFinite(min) ? { min } : {}), ...(Number.isFinite(max) ? { max } : {}), open: changed ? b.open : a.open } });
        };
        for (const p of [...this.parents.get(id)].sort())
            for (const r of this.rules(p))
                merge(r, false);
        const g = this.goals.get(id);
        if (g.hold)
            merge({ goal: g.id, owner: g.owner, measure: g.measure, hold: g.hold }, true);
        const result = [...rules.values()];
        this.obligations.set(id, result);
        return result;
    }
    serving(id) {
        this.exists(id);
        const found = new Set();
        const visit = (parent) => {
            for (const g of this.goals.values())
                if (g.serves?.includes(parent) && !found.has(g.id)) {
                    found.add(g.id);
                    visit(g.id);
                }
        };
        visit(id);
        return [...found].map(x => this.goals.get(x));
    }
    governedWorkspaces(id) {
        this.exists(id);
        const descends = (child) => this.parents.get(child).some(p => p === id || descends(p));
        return [...this.goals.values()].filter(g => g.workspace && descends(g.id));
    }
    lockfile() {
        const workspaces = {};
        for (const g of [...this.goals.values()].sort((a, b) => a.id.localeCompare(b.id)))
            if (g.workspace)
                workspaces[g.id] = this.rules(g.id).map(r => ({ goal: r.goal, identity: measureIdentity(r.measure), hold: r.hold }));
        return { workspaces, ...(this.lock ? { hash: this.lock } : {}) };
    }
}
export function resolve(goals) {
    return new Resolution(goals);
}
export function loosenings(before, after) {
    const found = [];
    for (const [id, rules] of before.obligations)
        for (const a of rules) {
            const b = after.obligations.get(id)?.find(b => measureIdentity(a.measure) === measureIdentity(b.measure));
            if (!b || ('choice' in a.hold && ('choice' in b.hold) && canonical(a.hold.choice) !== canonical(b.hold.choice)) || (!('choice' in a.hold) && !('required' in a.hold) && !('choice' in b.hold) && !('required' in b.hold) && ((b.hold.min ?? -Infinity) < (a.hold.min ?? -Infinity) || (b.hold.max ?? Infinity) > (a.hold.max ?? Infinity))))
                found.push(`${id}:${a.goal}`);
        }
    return found;
}
