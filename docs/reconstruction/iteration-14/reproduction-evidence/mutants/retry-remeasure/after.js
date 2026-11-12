/** Submission evaluates a fresh candidate, then atomically records its complete outcome. */
import { goal, timestamp, refComponent, validateReview } from './goal.js';
import { measureIdentity } from './graph.js';
import { hash } from './signing.js';
import { measure, trackingBound } from './measurement.js';
import { signRecord } from './records.js';
export function authorize(c, a) {
    if (!a.requestId || !a.why?.trim())
        throw Error('Request id and rationale are required');
    c.trust.actor(a.actor.id, a.accountable);
    if (!c.trust.verify(a.actor.id, { challenge: a.requestId }, a.actor.sign({ challenge: a.requestId })))
        throw Error('Actor key is not trusted');
}
export function body(c, id, a, kind, extra = {}) {
    return { previous: c.reader.sync(id).tip, kind, requestId: a.requestId, goal: id, lock: c.resolution.lock, actor: a.actor.id, accountable: a.accountable, engine: c.signer.id, serves: a.serves ?? [], why: a.why, at: c.now(), inputs: [], results: [], blocks: [], ...extra };
}
export function targets(c, s) {
    for (const scope of [s.scope, ...Object.values(s.scopes ?? {})])
        if (scope !== undefined)
            refComponent(scope);
    const ids = s.goals ?? (s.goal ? [s.goal] : []);
    if (!ids.length || new Set(ids).size !== ids.length)
        throw Error('Unique targets required');
    return ids.map(id => {
        const g = c.resolution.goals.get(id);
        if (!g?.workspace)
            throw Error(`Target needs workspace: ${id}`);
        return g;
    });
}
function replay(c, s, gs) {
    for (const g of c.resolution.goals.values()) {
        const prior = c.reader.sync(g.id).requests.get(s.requestId);
        if (prior) {
            if (!['land', 'reject', 'override'].includes(prior.kind))
                throw Error('Request id belongs to a different operation');
            const records = (prior.targets ?? [prior.goal]).map(id => {
                const r = c.reader.sync(id).requests.get(s.requestId);
                if (!r)
                    throw Error('Incomplete request ledger');
                return structuredClone(r);
            });
            return { status: prior.kind === 'reject' ? 'reject' : 'land', head: prior.head, results: structuredClone(prior.results), blocks: structuredClone(prior.blocks), records, repairGoals: [...new Map(records.flatMap(r => r.override ? [[r.override.repair.id, r.override.repair]] : [])).values()] };
        }
    }
}
export async function evaluate(c, s, gs) {
    const snapshots = gs.map(g => ({ g, p: c.reader.sync(g.id), tip: c.reader.sync(g.id).tip }));
    const workspaces = [...new Set(gs.map(g => g.workspace))];
    if (workspaces.length !== 1)
        throw Error('One change must target one shared workspace');
    const workspace = workspaces[0], head = c.store.head(workspace), blocks = [];
    const add = (goal, code, reason) => blocks.push({ goal, code, reason });
    const repairGoals = new Set(snapshots.flatMap(x => [...x.p.overrides.values()].map(o => o.repair.id)));
    for (const id of s.serves ?? [])
        if (!c.resolution.goals.has(id) && !repairGoals.has(id))
            throw Error(`Unknown serves goal ${id}`);
    let candidate = head;
    try {
        candidate = c.store.candidate(workspace, s.base, s.change);
    }
    catch (error) {
        add(gs[0].id, 'merge', String(error));
    }
    const rules = new Map();
    for (const g of gs) {
        for (const r of c.resolution.rules(g.id))
            rules.set(hash([r.goal, measureIdentity(r.measure), r.hold]), r);
        if (g.measure && !([...rules.values()].some(r => r.goal === g.id && measureIdentity(r.measure) === measureIdentity(g.measure))))
            rules.set(`tracking:${g.id}`, { goal: g.id, owner: g.owner, measure: g.measure, hold: trackingBound(g.measure) });
    }
    const results = [], admitted = new Map();
    for (const r of rules.values()) {
        const measured = measure(r, s.inputs ?? [], candidate, s.actor.id, s.accountable, c.trust);
        results.push(measured.result);
        if (measured.input)
            admitted.set(measured.input.hash, measured.input);
        if (c.resolution.goals.get(r.goal)?.hold && measured.result.verdict !== 'pass')
            add(r.goal, 'hold', measured.result.reason ?? 'Hold failed');
    }
    await Promise.resolve(); // Permit independent writers to run before authorization and CAS.
    const authorizedAt = c.now(), claims = [];
    for (const g of gs) {
        const scope = s.scopes?.[g.id] ?? s.scope;
        if (scope) {
            const claim = c.store.claim(g.id, scope);
            if (!claim)
                add(g.id, 'claim-absent', 'Claim is absent');
            else if (Date.parse(claim.expires) <= Date.parse(authorizedAt))
                add(g.id, 'claim-expired', 'Claim expired');
            else if (claim.actor !== s.actor.id)
                add(g.id, 'claim-holder', 'Claim held by another actor');
            else
                claims.push({ goal: g.id, scope, expected: claim.record, value: null });
        }
    }
    const expired = snapshots.flatMap(x => [...x.p.overrides.values()].filter(o => Date.parse(o.expires) <= Date.parse(authorizedAt)).map(o => ({ id: x.g.id, o })));
    for (const { id, o } of expired)
        if (!s.serves?.includes(o.repair.id))
            add(id, 'repair-only', `Expired override requires ${o.repair.id}`);
    let override;
    if (s.override) {
        const failed = [...new Set(blocks.filter(b => b.code === 'hold').map(b => b.goal))].sort(), requested = [...s.override.holds].sort();
        const expires = s.override.expires ?? new Date(Date.parse(authorizedAt) + 72 * 3600000).toISOString();
        if (expired.length)
            add(gs[0].id, 'second-bypass', 'An expired override cannot be bypassed again');
        else if (!s.actor.id.startsWith('op:') || !s.override.reason.trim() || !timestamp(expires) || Date.parse(expires) <= Date.parse(authorizedAt) || hash(failed) !== hash(requested) || !failed.length)
            add(gs[0].id, 'override', 'Override must name exactly the failing holds, a person, reason and future expiry');
        else {
            const owner = s.override.owner ?? s.actor.id;
            if (!owner.startsWith('op:') || !c.trust.has(owner))
                throw Error('Repair needs a trusted named person');
            const repair = goal({ id: `${gs[0].id}.repair.${hash(s.requestId).slice(0, 12)}`, statement: `Restore compliance with ${requested.join(', ')}`, owner, nextReview: { at: expires }, serves: gs.map(g => g.id) });
            override = { holds: requested, reason: s.override.reason, expires, repair };
        }
    }
    const stopping = blocks.filter(b => !(override && b.code === 'hold' && override.holds.includes(b.goal)));
    const lands = stopping.length === 0;
    const records = snapshots.map(({ g, tip }) => signRecord(body(c, g.id, s, lands ? (override ? 'override' : 'land') : 'reject', { previous: tip, at: authorizedAt, head: lands ? candidate : head, results, blocks: stopping, inputs: [...admitted.keys()], targets: gs.map(g => g.id), ...(lands ? { expectation: s.expectation, override, claim: (() => {
                const scope = s.scopes?.[g.id] ?? s.scope;
                const held = scope ? c.store.claim(g.id, scope) : null;
                return held ? c.store.record(held.record).claim : undefined;
            })() } : {}) }), s.actor, c.signer));
    return { outcome: { status: lands ? 'land' : 'reject', head: lands ? candidate : head, results: records[0].results, blocks: records[0].blocks, records, repairGoals: [...new Map(records.flatMap(r => r.override ? [[r.override.repair.id, r.override.repair]] : [])).values()] }, write: { appends: records.map(r => ({ goal: r.goal, expected: r.previous, record: r })), heads: lands ? [{ workspace, expected: head, value: candidate }] : [{ workspace, expected: head, value: head }], claims: lands ? claims : [], inputs: [...admitted.values()] } };
}
export async function submit(c, s, preview = false) {
    authorize(c, s);
    if (s.expectation) {
        if (!s.expectation.outcome.trim())
            throw Error('Expectation needs an outcome');
        validateReview(s.expectation.when);
    }
    const gs = targets(c, s);
    let cached; for (let attempt = 0; attempt <= c.retries; attempt++) {
        const prior = replay(c, s, gs);
        if (prior)
            return prior;
        const evaluation = cached ??= await evaluate(c, s, gs);
        if (preview)
            return { ...evaluation.outcome, records: [] };
        if (c.store.write(evaluation.write)) {
            for (const g of gs)
                c.reader.sync(g.id);
            return evaluation.outcome;
        }
    }
    return { status: 'conflict', results: [], blocks: [{ goal: gs[0].id, code: 'conflict', reason: 'Concurrent update; retry with the same request id' }], records: [], repairGoals: [], retryable: true };
}
