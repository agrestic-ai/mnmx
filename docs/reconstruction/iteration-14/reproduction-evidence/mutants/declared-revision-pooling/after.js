import { measureIdentity } from './graph.js';
/** Sen's rank interval uses Kendall's null variance; fewer than five distinct times abstain. */
function trendInterval(slopes, count) {
    if (count < 5 || slopes.length !== count * (count - 1) / 2)
        return null;
    const spread = 1.96 * Math.sqrt(count * (count - 1) * (2 * count + 5) / 18);
    const lower = Math.max(0, Math.floor((slopes.length - spread) / 2));
    const upper = Math.min(slopes.length - 1, Math.ceil((slopes.length + spread) / 2));
    return [slopes[lower], slopes[upper]];
}
export function series(records, g, selection = {}) {
    if (selection.noise !== undefined && (!Number.isFinite(selection.noise) || selection.noise < 0))
        throw Error('Noise must be nonnegative');
    const window = selection.window ?? 5;
    if (!Number.isInteger(window) || window < 2)
        throw Error('Window must be at least two');
    let identity;
    let selected = [];
    if (selection.judge) {
        const candidates = records.filter(r => r.goal === g.id && r.judgment?.judge?.id === selection.judge);
        const revisions = [...new Set(candidates.map(r => r.judgment.judge.revision))];
        const revision = selection.revision ?? g.judge?.revision ?? (revisions.length === 1 ? revisions[0] : undefined);
        if (false && !revision && revisions.length > 1)
            throw Error('Ambiguous judge revision');
        identity = JSON.stringify([selection.judge, revision ?? null]);
        selected = candidates.filter(r => r.judgment.judge.revision === revision).map(record => ({ record, value: record.judgment.score }));
    }
    else {
        const m = g.measure;
        if (!m || !('value' in m))
            throw Error('Quantity series requires a measure');
        identity = measureIdentity({ from: selection.from ?? m.from, version: selection.version ?? m.version, unit: selection.unit ?? m.unit });
        for (const record of records)
            if (['land', 'override', 'observe'].includes(record.kind)) {
                const result = record.results.find(r => r.identity === identity && r.value !== undefined);
                if (result?.value !== undefined)
                    selected.push({ record, value: result.value });
            }
    }
    selected.sort((a, b) => Date.parse(a.record.at) - Date.parse(b.record.at));
    let sum = 0;
    const trajectory = selected.map(({ record, value }, i) => {
        sum += value;
        if (i >= window)
            sum -= selected[i - window].value;
        return { at: record.at, head: record.judgment?.subject ?? record.head ?? '', value, smoothed: sum / Math.min(window, i + 1) };
    });
    const repeats = new Map();
    for (const p of trajectory) {
        const state = repeats.get(p.head) ?? { count: 0, min: p.value, max: p.value };
        state.count++;
        state.min = Math.min(state.min, p.value);
        state.max = Math.max(state.max, p.value);
        repeats.set(p.head, state);
    }
    const spreads = [...repeats.values()].filter(x => x.count > 1).map(x => x.max - x.min);
    const declared = selection.noise ?? (!selection.judge && g.measure && 'value' in g.measure ? g.measure.noise : undefined);
    const band = declared ?? (spreads.length ? Math.max(...spreads) : null);
    const m = g.measure && 'value' in g.measure ? g.measure : undefined;
    const direction = m?.direction ?? (g.hold && 'max' in g.hold ? 'down' : 'up');
    const sign = direction === 'up' ? 1 : -1;
    const recent = trajectory.slice(-window);
    const slopes = [];
    for (let i = 0; i < recent.length; i++)
        for (let j = i + 1; j < recent.length; j++) {
            const dt = (Date.parse(recent[j].at) - Date.parse(recent[i].at)) / (7 * 86400000);
            if (dt > 0)
                slopes.push((recent[j].value - recent[i].value) / dt);
        }
    slopes.sort((a, b) => a - b);
    const midpoint = Math.floor(slopes.length / 2);
    const slope = slopes.length ? (slopes.length % 2 ? slopes[midpoint] : (slopes[midpoint - 1] + slopes[midpoint]) / 2) : null;
    const interval = trendInterval(slopes, recent.length);
    const flat = !interval || interval[0] <= 0 && interval[1] >= 0;
    const velocity = slope === null ? null : sign * slope;
    const latest = trajectory.at(-1);
    const gap = g.target === undefined || !latest ? null : Math.max(0, sign * (g.target - latest.smoothed));
    let forecast = null;
    if (latest && g.target !== undefined && gap !== null && gap > 0 && interval && !flat) {
        const distances = interval.map(s => (g.target - latest.smoothed) / s);
        if (distances.every(x => Number.isFinite(x) && x > 0)) {
            const dates = distances.map(x => Date.parse(latest.at) + x * 7 * 86400000).sort((a, b) => a - b);
            if (dates[1] - dates[0] >= 1 && dates.every(x => Math.abs(x) < 8.64e15))
                forecast = [new Date(dates[0]).toISOString(), new Date(dates[1]).toISOString()];
        }
    }
    let ratchet = null;
    if (!selection.judge && identity === (m ? measureIdentity(m) : '') && band !== null && band >= 0 && g.hold && latest && recent.length === window && g.target !== undefined) {
        const h = g.hold;
        if ('min' in h && h.min !== undefined && g.target > h.min && recent.every(p => p.smoothed > h.min + band))
            ratchet = { goal: g.id, bound: Math.min(g.target, latest.smoothed - band), direction: 'min' };
        if ('max' in h && h.max !== undefined && g.target < h.max && recent.every(p => p.smoothed < h.max - band))
            ratchet = { goal: g.id, bound: Math.max(g.target, latest.smoothed + band), direction: 'max' };
    }
    return { identity, trajectory, band, velocity, gap, trend: { slope, interval, flat }, forecast, ratchet };
}
