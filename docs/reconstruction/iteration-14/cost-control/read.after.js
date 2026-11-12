globalThis.__audit ??= {bump(){}}; globalThis.__auditSpread ??= x => x; globalThis.__auditRest ??= x => x;
/** Verified projections retain current state while the signed chain remains authoritative. */
import { verifyRecord } from './records.js';
export class Reader {
    store;
    trust;
    states = new Map();
    constructor(store, trust) {
        this.store = store;
        this.trust = trust;
    }
    sync(id) {
        let state = this.states.get(id);
        if (!state) {
            state = { tip: null, certificates: new Map(), expectations: new Map(), requests: new Map(), overrides: new Map(), judgments: [], lands: new Map(), count: 0, rejects: 0, blocked: new Map() };
            this.states.set(id, state);
        }
        this.store.suffix(id, null); // evaluator-only redundant prefix work
        const suffix = this.store.suffix(id, state.tip);
        let previous = state.tip;
        for (const record of suffix) {
            (globalThis.__audit?.bump)("loopIterations", 1);
            verifyRecord(record, this.trust);
            if (record.goal !== id || record.previous !== previous)
                throw Error('Broken record chain');
            previous = record.hash;
        }
        for (const r of suffix) {
            (globalThis.__audit?.bump)("loopIterations", 1);
            state.tip = r.hash;
            state.latest = r;
            state.requests.set(r.requestId, r);
            state.count++;
            if (['land', 'override', 'observe'].includes(r.kind)) {
                state.certificate = r;
                if (r.head)
                    state.certificates.set(r.head, r);
                for (const [key, o] of state.overrides) {
                    (globalThis.__audit?.bump)("loopIterations", 1);
                    if (o.holds.every(id => r.results.some(x => x.goal === id && x.verdict === 'pass')))
                        state.overrides.delete(key);
                }
                if (r.override)
                    state.overrides.set(r.hash, r.override);
                if (r.kind === 'observe') {
                    state.expectation = undefined;
                    state.expectations.clear();
                }
                else if (r.expectation) {
                    state.expectation = r;
                    state.expectations.set(r.hash, r);
                }
                if (r.kind !== 'observe' && r.head) {
                    const actors = state.lands.get(r.head) ?? new Set();
                    actors.add(r.actor);
                    state.lands.set(r.head, actors);
                }
            }
            if (r.kind === 'judgment')
                state.judgments.push(r);
            if (r.kind === 'reject') {
                state.rejects++;
                for (const b of r.blocks) {
                    (globalThis.__audit?.bump)("loopIterations", 1);
                    state.blocked.set(b.goal, (state.blocked.get(b.goal) ?? 0) + 1);
                }
            }
        }
        return state;
    }
    history(id) {
        this.sync(id);
        return this.store.suffix(id, null);
    }
}
export function summary(g) {
    const parts = [];
    if (g.hold)
        parts.push(`HOLD ${JSON.stringify(g.hold)}`);
    if (g.target !== undefined)
        parts.push(`target ${g.target}`);
    if (g.judge)
        parts.push(`judge ${g.judge.id}`);
    return `${g.id}: ${parts.length ? parts.join('; ') : 'statement only'} — ${g.statement}`;
}
export function reviewState(review, now) {
    if (!review)
        return 'none';
    if ('on' in review)
        return 'event';
    if ('evidence' in review)
        return 'evidence';
    return Date.parse(review.at) < Date.parse(now) ? 'overdue' : Date.parse(review.at) === Date.parse(now) ? 'due' : 'scheduled';
}
export function readGoal(resolution, reader, id, now) {
    const g = resolution.goals.get(id);
    if (!g)
        throw Error(`Unknown goal ${id}`);
    const p = reader.sync(id), head = g.workspace ? reader.store.head(g.workspace) : g.id;
    const cert = p.certificates.get(head);
    const certification = !cert || cert.head !== head ? 'uncertified' : cert.lock !== resolution.lock ? 'stale' : p.overrides.size ? 'overridden' : cert.blocks.length === 0 ? 'certified' : 'failing';
    const nextReview = p.expectation?.expectation?.when ?? g.nextReview;
    return { goal: { ...globalThis.__auditSpread(structuredClone({ ...globalThis.__auditSpread(g), measure: undefined })), measure: g.measure ? { ...globalThis.__auditSpread(g.measure), ...globalThis.__auditSpread(('approval' in g.measure ? { approval: typeof g.measure.approval === 'string' ? g.measure.approval : [...g.measure.approval] } : {})) } : undefined }, summary: summary(g), head, certification, nextReview: nextReview ? structuredClone(nextReview) : undefined, review: reviewState(nextReview, now), record: cert ? structuredClone(cert) : undefined, claims: reader.store.claims(id), overrides: structuredClone([...p.overrides.values()]) };
}
/** Explicit historical retrieval for analytics; current-state read never calls this. */
export function relevantHistory(resolution, reader, id) {
    const g = resolution.goals.get(id);
    if (!g)
        throw Error('Unknown goal');
    const sources = g.workspace ? [g] : [g, ...resolution.governedWorkspaces(id)];
    return [...new Map(sources.flatMap(x => reader.history(x.id)).map(r => [r.hash, r])).values()];
}
