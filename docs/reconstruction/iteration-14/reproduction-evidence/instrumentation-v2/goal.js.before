export function refComponent(value) {
    if (!value || value === '@' || /[\s~^:?*\[\\/\x00-\x1f\x7f]/.test(value) || value.includes('..') || value.includes('@{') || value.startsWith('.') || value.endsWith('.') || value.endsWith('.lock'))
        throw Error(`Invalid ref component: ${value}`);
}
export const demonstrated = { from: 'artifact:demonstrated', version: 1, unit: 'entries', value: () => {
        throw Error('Bind demonstrated with goal()');
    } };
export function validateGoal(g) {
    refComponent(g.id);
    if (!/^(op|team|role):\S+$/.test(g.owner))
        throw Error(`Invalid accountable owner for ${g.id}`);
    if (!g.statement?.trim())
        throw Error(`Empty statement: ${g.id}`);
    if (!['active', 'waiting', 'blocked', 'finished', 'stopped'].includes(g.state))
        throw Error(`Invalid lifecycle: ${g.id}`);
    if (['active', 'waiting', 'blocked'].includes(g.state) && !g.nextReview)
        throw Error(`Next review required: ${g.id}`);
    if (g.nextReview)
        validateReview(g.nextReview);
    for (const [id, entry] of Object.entries(g.acceptance ?? {}))
        if (!/^[a-z]+(?:-[a-z]+)*$/.test(id) || !entry.trim())
            throw Error(`Invalid acceptance: ${g.id}#${id}`);
    if (!!g.judge !== !!g.criteria)
        throw Error(`Judge requires criteria: ${g.id}`);
    if (g.judge && (!g.judge.id || !g.judge.model || !g.judge.prompt || !Object.keys(g.criteria.scale).length))
        throw Error('Invalid judgment definition');
    const m = g.measure;
    if (m && (!m.from?.trim() || !['string', 'number'].includes(typeof m.version) || (typeof m.version === 'number' && !Number.isFinite(m.version)) || ['value', 'check', 'approval'].filter(k => k in m).length !== 1 || ('value' in m && (!m.unit || typeof m.value !== 'function')) || ('check' in m && typeof m.check !== 'function')))
        throw Error(`Invalid measure: ${g.id}`);
    if (m && 'value' in m && m.noise !== undefined && (!Number.isFinite(m.noise) || m.noise < 0))
        throw Error('Noise must be nonnegative');
    if (g.target !== undefined && (!m || !('value' in m) || !Number.isFinite(g.target)))
        throw Error(`Target requires quantity: ${g.id}`);
    if (!g.hold)
        return;
    if (!m || /^(judge|judgment):/.test(m.from))
        throw Error(`Hold requires mechanical measure: ${g.id}`);
    if ('value' in m) {
        if ('choice' in g.hold || 'required' in g.hold || (g.hold.min === undefined && g.hold.max === undefined) || [g.hold.min, g.hold.max].some(x => x !== undefined && !Number.isFinite(x)) || (g.hold.min ?? -Infinity) > (g.hold.max ?? Infinity))
            throw Error(`Invalid quantity bound: ${g.id}`);
    }
    else if ('check' in m ? !('choice' in g.hold) : !('required' in g.hold) || g.hold.required !== true)
        throw Error(`Measure/hold mismatch: ${g.id}`);
    if ('approval' in m && (!(typeof m.approval === 'string' ? [m.approval] : m.approval).length || !(typeof m.approval === 'string' ? [m.approval] : m.approval).every(x => /^op:\S+$/.test(x))))
        throw Error('Approvals name people');
}
export function validateReview(review) {
    if ('at' in review ? !timestamp(review.at) : !('on' in review ? review.on : review.evidence)?.trim())
        throw Error('Invalid review');
}
export function timestamp(s) {
    const match = /^(\d{4})-(\d\d)-(\d\d)T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?(?:Z|[+-]\d\d:[0-5]\d)$/.exec(s);
    if (!match || !Number.isFinite(Date.parse(s)))
        return false;
    const year = Number(match[1]), month = Number(match[2]), day = Number(match[3]);
    const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
    const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    return month >= 1 && month <= 12 && day >= 1 && day <= days[month - 1];
}
function factory(defaults) {
    const define = ((input) => {
        const g = { state: 'active', ...defaults, ...input };
        if (Array.isArray(input.acceptance)) {
            const entries = {};
            for (const [id, text] of input.acceptance) {
                if (Object.hasOwn(entries, id))
                    throw Error(`Duplicate acceptance entry: ${id}`);
                entries[id] = text;
            }
            g.acceptance = entries;
        }
        if (g.measure === demonstrated) {
            const entries = Object.keys(g.acceptance ?? {});
            if (!entries.length)
                throw Error('demonstrated requires acceptance entries');
            g.measure = { ...demonstrated, from: `artifact:demonstrated:${g.id}`, value: data => {
                    const found = new Set(Array.isArray(data) ? data : data.demonstrated);
                    return entries.filter(x => !found.has(x)).length;
                } };
        }
        if (g.hold === true)
            g.hold = { required: true };
        validateGoal(g);
        return g;
    });
    define.with = more => factory({ ...defaults, ...more });
    return define;
}
export const goal = factory({});
export function agent(judge) {
    if (!judge.id || !judge.model || !judge.prompt)
        throw Error('Incomplete judge');
    return { ...judge };
}
