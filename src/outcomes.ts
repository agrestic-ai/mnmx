/** External observations are supplied by a trusted host after checking their evidence.
 * A snapshot is a level, never an additive change or a submission verdict. */
export type OutcomeSeries = {
  project: string; goal: string; measure: string; version: number; unit: string; cohort: string;
};
export type OutcomeSample = OutcomeSeries & {
  id: string; at: string; subject: string; evidence: string;
  value: number | null; eligible?: number; note?: string;
};

const fields = ["project", "goal", "measure", "version", "unit", "cohort"] as const;
function key(row: OutcomeSeries) {
  if (!Number.isSafeInteger(row.version) || row.version < 1 ||
      fields.some(k => k !== "version" && !text(row[k]))) throw Error("Invalid outcome identity");
  return JSON.stringify(fields.map(k => row[k]));
}
function text(value: unknown) { return typeof value === "string" && value.trim().length > 0; }
function instant(at: string) {
  if (!text(at) || !/(Z|[+-]\d\d:\d\d)$/.test(at) || !Number.isFinite(Date.parse(at)))
    throw Error("Expected a zoned observation time");
  return Date.parse(at);
}

export function outcomeHistory(series: OutcomeSeries, samples: readonly OutcomeSample[], asOf: string) {
  const expected = key(series), until = instant(asOf);
  const unique = new Map<string, OutcomeSample>();
  for (const s of samples) {
    if (key(s) !== expected || instant(s.at) > until) continue;
    if (![s.id, s.evidence, s.subject].every(text) || (s.value !== null && !Number.isFinite(s.value)) ||
        (s.eligible !== undefined && (!Number.isSafeInteger(s.eligible) || s.eligible < 0)) ||
        (s.note !== undefined && !text(s.note))) throw Error("Invalid outcome sample");
    const prior = unique.get(s.id);
    if (prior && (["at","subject","evidence","value","eligible","note"] as const).some(k => prior[k] !== s[k]))
      throw Error("Conflicting outcome sample " + s.id);
    unique.set(s.id, s);
  }
  const rows = [...unique.values()].sort((a,b) => instant(a.at)-instant(b.at) || a.id.localeCompare(b.id));
  return {series, asOf, latest: rows.at(-1) ?? null, windows: [7, 30].map(days => {
    const window = rows.filter(r => instant(r.at) > until - days * 86400000);
    const first = window[0], last = window.at(-1);
    // A single reading, changed denominator, or missing endpoint cannot imply improvement.
    const change = first && last && instant(first.at) < instant(last.at) && first.eligible === last.eligible &&
      first.value !== null && last.value !== null ? last.value - first.value : null;
    return {days, samples: window.length, measured: window.filter(r => r.value !== null).length,
      first: first ?? null, last: last ?? null, change};
  })};
}
