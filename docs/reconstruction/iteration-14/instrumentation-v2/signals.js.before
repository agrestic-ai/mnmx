import { readGoal, relevantHistory, reviewState } from './read.js';
import { series } from './series.js';
import { agreement } from './judges.js';
export function signals(c, id, tolerance = 0) {
    const g = c.resolution.goals.get(id);
    if (!g)
        throw Error('Unknown goal');
    const history = relevantHistory(c.resolution, c.reader, id), state = c.reader.sync(id), view = readGoal(c.resolution, c.reader, id, c.now());
    const own = g.measure && 'value' in g.measure ? series(history, g) : null;
    let drift = false;
    if (g.judge) {
        const revisions = [...new Set(state.judgments.flatMap(r => r.judgment?.judge ? [r.judgment.judge.revision] : []))];
        const revision = g.judge.revision ?? revisions.at(-1);
        const scores = revision ? series(state.judgments, g, { judge: g.judge.id, revision }) : null;
        const holders = c.resolution.serving(id).filter(s => c.resolution.rules(s.id).length > 0);
        drift = !!scores && scores.trend.slope !== null && scores.trend.slope < 0 && !scores.trend.flat && holders.every(s => {
            const cert = c.reader.sync(s.id).certificate;
            return !!cert && c.resolution.rules(s.id).every(rule => cert.results.some(r => r.goal === rule.goal && r.verdict === 'pass'));
        });
    }
    const lands = history.filter(r => r.kind === 'land' || r.kind === 'override');
    const overrides = [...state.overrides.entries()].map(([record, o]) => ({ record, ...o, ageHours: (Date.parse(c.now()) - Date.parse(c.store.record(record).at)) / 3600000 }));
    const sizing = [];
    const unfinished = new Map();
    for (const r of history) {
        if (!r.claim)
            continue;
        const key = `${r.goal}/${r.claim.scope}`;
        const previous = unfinished.get(key);
        if (r.kind === 'claim') {
            if (previous)
                previous.row.expiredUnfinished = Date.parse(previous.record.claim.expires) <= Date.parse(r.at);
            const row = { scope: r.claim.scope, estimate: r.claim.estimate, hours: null, expiredUnfinished: false };
            sizing.push(row);
            unfinished.set(key, { record: r, row });
        }
        else if (previous && ['land', 'override'].includes(r.kind) && r.actor === previous.record.actor) {
            previous.row.hours = (Date.parse(r.at) - Date.parse(previous.record.at)) / 3600000;
            unfinished.delete(key);
        }
        else if (previous && r.kind === 'checkpoint' && r.progress?.released) {
            previous.row.expiredUnfinished = Date.parse(previous.record.claim.expires) <= Date.parse(r.at);
            unfinished.delete(key);
        }
    }
    for (const { record, row } of unfinished.values())
        row.expiredUnfinished = Date.parse(record.claim.expires) <= Date.parse(c.now());
    return { stalled: !!own && own.gap !== null && own.gap > 0 && (own.velocity === null || own.velocity <= 0 || own.trend.flat), drift, friction: { lands: lands.length, rejections: state.rejects, rejectionRate: lands.length + state.rejects ? state.rejects / (lands.length + state.rejects) : 0, blocked: Object.fromEntries(state.blocked), overrides, oldestOverrideHours: overrides.length ? Math.max(...overrides.map(x => x.ageHours)) : null }, sizing, calibration: agreement(state.judgments, tolerance), followUp: { overdue: view.review === 'overdue' || view.review === 'due' || [...state.expectations.values()].some(r => ['due', 'overdue'].includes(reviewState(r.expectation.when, c.now()))), expectation: state.expectation?.expectation, outstanding: [...state.expectations.values()].map(r => ({ requestId: r.requestId, expectation: r.expectation, review: reviewState(r.expectation.when, c.now()) })) }, failing: !!state.certificate?.results.some(r => c.resolution.goals.get(r.goal)?.hold && r.verdict !== 'pass'), openOverride: state.overrides.size > 0 };
}
export function rollup(c, id) {
    return c.resolution.serving(id).flatMap(g => {
        const s = signals(c, g.id);
        return s.stalled || s.drift || s.followUp.overdue || s.failing || s.openOverride ? [{ goal: g.id, stalled: s.stalled, drifting: s.drift, overdue: s.followUp.overdue, failing: s.failing, openOverride: s.openOverride }] : [];
    });
}
