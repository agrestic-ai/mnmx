/** Judgments preserve the judged definition and compare independent scores on the same subject. */
import { authorize, body } from './submit.js';
import { signRecord } from './records.js';
export function judgment(c, a) {
    authorize(c, a);
    for (const id of a.serves ?? [])
        if (!c.resolution.goals.has(id))
            throw Error('Unknown serves goal');
    const g = c.resolution.goals.get(a.goal);
    if (!g?.judge || !g.criteria)
        throw Error('Goal has no judge');
    if (!Number.isFinite(a.score) || !Object.hasOwn(g.criteria.scale, String(a.score)) || !a.subject || !a.rationale.trim())
        throw Error('Invalid judgment');
    if (a.actor.id.startsWith('op:')) {
        if (a.judge)
            throw Error('Operators record their own score');
    }
    else if (!a.judge || a.judge.id !== g.judge.id || !a.judge.revision || g.judge.revision && a.judge.revision !== g.judge.revision)
        throw Error('Judge identity/revision mismatch');
    for (const served of [g, ...c.resolution.serving(g.id)])
        if (c.reader.sync(served.id).lands.get(a.subject)?.has(a.actor.id))
            throw Error('The landing actor cannot judge its own work');
    if (a.corroborates) {
        const prior = c.store.record(a.corroborates);
        if (prior.goal !== g.id || prior.judgment?.subject !== a.subject || !prior.judgment.judge)
            throw Error('Corroboration must name same goal and subject');
    }
    const r = signRecord(body(c, g.id, a, 'judgment', { head: a.subject, judgment: { subject: a.subject, score: a.score, rationale: a.rationale, judge: a.judge, corroborates: a.corroborates, snapshot: { statement: g.statement, acceptance: g.acceptance, criteria: g.criteria } } }), a.actor, c.signer);
    if (!c.store.write({ appends: [{ goal: g.id, expected: r.previous, record: r }] }))
        throw Error('Judgment conflicted');
    return r;
}
export function agreement(records, tolerance = 0) {
    const groups = new Map();
    for (const r of records)
        if (r.judgment) {
            const key = JSON.stringify([r.goal, r.judgment.subject]);
            const group = groups.get(key) ?? [];
            group.push(r);
            groups.set(key, group);
        }
    const judges = new Map();
    let operatorMatches = 0, operatorPairs = 0;
    for (const group of groups.values()) {
        const ops = group.filter(r => r.actor.startsWith('op:'));
        for (let i = 0; i < ops.length; i++)
            for (let j = i + 1; j < ops.length; j++)
                if (ops[i].actor !== ops[j].actor) {
                    operatorPairs++;
                    if (Math.abs(ops[i].judgment.score - ops[j].judgment.score) <= tolerance)
                        operatorMatches++;
                }
        for (const r of group.filter(r => r.judgment?.judge)) {
            const j = r.judgment, key = JSON.stringify([j.judge.id, j.judge.revision]);
            const count = judges.get(key) ?? { matches: 0, pairs: 0 };
            for (const op of ops) {
                count.pairs++;
                if (Math.abs(op.judgment.score - j.score) <= tolerance)
                    count.matches++;
            }
            judges.set(key, count);
        }
    }
    return { judges: [...judges].map(([identity, c]) => ({ identity, ...c, agreement: c.pairs ? c.matches / c.pairs : null })), operators: { matches: operatorMatches, pairs: operatorPairs, agreement: operatorPairs ? operatorMatches / operatorPairs : null } };
}
