/** One distinct opportunity to improve an outcome. A change is signed in the
 * direction of improvement. Omit it when the outcome was not observed. */
export type ProgressAttempt = {
  id: string;
  at: string;
  change?: number;
  available?: boolean;
};

export type ProgressInput = {
  asOf: string;
  attempts: readonly ProgressAttempt[];
  /** False for a satisfied or deliberately closed outcome. */
  open?: boolean;
  minimumAttempts?: number;
  /** Optional minimum net improvement per observed attempt. */
  minimumRate?: number;
};

function instant(at: string): number {
  const ms = Date.parse(at);
  if (!Number.isFinite(ms) || !/(Z|[+-]\d\d:\d\d)$/.test(at)) throw new Error("Expected a timestamp with time zone");
  return ms;
}

/** Advisory only. Keep evidence gaps and eligibility separate from measured results.
 * Hosts may replay their own outcome ledger without creating engine records. */
export function reviewProgress(input: ProgressInput) {
  const until = instant(input.asOf);
  const minimum = input.minimumAttempts ?? 4;
  const rate = input.minimumRate ?? 0;
  if (!Number.isSafeInteger(minimum) || minimum < 1 || !Number.isFinite(rate) || rate < 0)
    throw new Error("Invalid progress threshold");
  const attempts = new Map<string, ProgressAttempt>();
  for (const row of input.attempts) {
    const at = instant(row.at);
    if (at > until || at <= until - 30 * 86400000) continue;
    if (!row.id.trim() || (row.change !== undefined && !Number.isFinite(row.change))
      || (row.available !== undefined && typeof row.available !== "boolean"))
      throw new Error("Invalid progress attempt");
    const prior = attempts.get(row.id);
    if (prior && (prior.at !== row.at || prior.change !== row.change || prior.available !== row.available))
      throw new Error("Conflicting progress attempt " + row.id);
    attempts.set(row.id, row);
  }
  const windows = [7, 30].map(days => {
    const since = until - days * 86400000;
    const rows = [...attempts.values()].filter(row => instant(row.at) > since);
    const values = rows.flatMap(row => row.change === undefined ? [] : [row.change]);
    const change = values.length ? values.reduce((sum, value) => sum + value, 0) : null;
    const excluded = rows.filter(row => row.available === false).length;
    const reasons: ("excluded" | "unmeasured" | "flat" | "declining" | "below-rate")[] = [];
    if (input.open !== false && rows.length >= minimum) {
      if (excluded === rows.length) reasons.push("excluded");
      if (values.length * 2 < rows.length || change === null) reasons.push("unmeasured");
      else if (change < 0) reasons.push("declining");
      else if (change === 0) reasons.push("flat");
      else if (change / values.length < rate) reasons.push("below-rate");
    }
    return {days, attempts: rows.length, measured: values.length, change, excluded, reasons};
  });
  return {asOf: input.asOf, windows, review: windows.some(window => window.reasons.length > 0)};
}

export type ProgressReview = ReturnType<typeof reviewProgress>;
