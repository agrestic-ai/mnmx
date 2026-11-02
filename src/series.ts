/**
 * Every record carries every quantity, so each goal accumulates a series per
 * measure with no extra storage. Trajectories are smoothed, trends are robust,
 * forecasts are ranges or nothing, and nothing reacts inside the noise band.
 */
import type { Hash } from "./hash.ts";
import { isThreshold, type Goal, type Threshold } from "./goal.ts";
import { recordHash, type Record } from "./record.ts";
import { includesZero, median, movingMedian, theilSen } from "./stats.ts";

export type Point = { at: string; value: number; record: Hash; head?: Hash };

export type SeriesOptions = {
  version?: number;
  /** For judgments: the judge identity whose scores to read. */
  judge?: string;
  window?: { since?: string; until?: string };
};

/** "artifact:coverage.changed" with version 2 matches results keyed "artifact:coverage.changed@2 %". */
const matches = (key: string, from: string, version?: number) =>
  version === undefined ? key.startsWith(`${from}@`) : key.startsWith(`${from}@${version}`) && !/^\d/.test(key.slice(`${from}@${version}`.length));

/**
 * Values on the goal's landed heads, in time order. Rejected submits are
 * excluded; judgments come from judgment records keyed by judge.
 */
export function series(records: Record[], measure: string, options: SeriesOptions = {}): Point[] {
  const inWindow = (at: string) =>
    (!options.window?.since || at >= options.window.since) && (!options.window?.until || at <= options.window.until);
  const points: Point[] = [];
  for (const r of records) {
    if (!inWindow(r.at)) continue;
    if (options.judge !== undefined) {
      if (r.kind === "judgment" && r.judgment?.judge === options.judge) {
        points.push({ at: r.at, value: r.judgment.score, record: recordHash(r), head: r.judgment.subject });
      }
      continue;
    }
    if (r.kind !== "land" && r.kind !== "override") continue;
    const version = options.version ?? latestVersion(records, measure);
    const result = r.results.find((x) => matches(x.measure, measure, version) && x.value !== undefined);
    if (result) points.push({ at: r.at, value: result.value!, record: recordHash(r), ...(r.head ? { head: r.head } : {}) });
  }
  return points;
}

function latestVersion(records: Record[], measure: string): number | undefined {
  let latest: number | undefined;
  for (const r of records) {
    for (const x of r.results) {
      if (!matches(x.measure, measure)) continue;
      const v = Number(x.measure.slice(measure.length + 1).split(" ")[0]);
      if (!Number.isNaN(v) && (latest === undefined || v > latest)) latest = v;
    }
  }
  return latest;
}

// ------------------------------------------------------------------ views

/** Which way is better. A `min` hold wants values up; a `max` hold wants them down. */
export type Direction = "up" | "down";

export function directionOf(goal: Goal): Direction {
  const hold = goal.hold;
  if (hold && isThreshold(hold)) return hold.max !== undefined && hold.min === undefined ? "down" : "up";
  return "up";
}

/** Where it has been: the series smoothed over a trailing window. */
export function trajectory(points: Point[], smooth = 3): Point[] {
  const values = movingMedian(points.map((p) => p.value), smooth);
  return points.map((p, i) => ({ ...p, value: values[i]! }));
}

export type Velocity = {
  /** Change per week in the smoothed value, signed so improvement is positive. */
  perWeek: number;
  ci: [number, number];
  /** The interval includes zero: shown as flat, never as improving or regressing. */
  flat: boolean;
  n: number;
};

export function velocity(smoothed: Point[], direction: Direction): Velocity | null {
  const fit = theilSen(smoothed.map((p) => ({ x: days(p.at), y: p.value })));
  if (!fit) return null;
  const sign = direction === "up" ? 1 : -1;
  const lo = sign * fit.ci[0] * 7;
  const hi = sign * fit.ci[1] * 7;
  const ci: [number, number] = [Math.min(lo, hi), Math.max(lo, hi)];
  return { perWeek: sign * fit.slope * 7, ci, flat: includesZero(ci), n: fit.n };
}

/** How far is left, as a non-negative distance in the measure's unit. */
export function gap(smoothed: Point[], target: number, direction: Direction): number | null {
  const current = smoothed.at(-1)?.value;
  if (current === undefined) return null;
  return Math.max(0, direction === "up" ? target - current : current - target);
}

/** A range of dates, or nothing: a single-date ETA is never shown. */
export function forecast(remaining: number | null, v: Velocity | null, from: Date): { from: Date; to: Date } | null {
  if (remaining === null || !v || v.flat || v.ci[0] <= 0) return null;
  if (remaining === 0) return { from, to: from };
  const week = 7 * 86_400_000;
  return { from: new Date(from.getTime() + (remaining / v.ci[1]) * week), to: new Date(from.getTime() + (remaining / v.ci[0]) * week) };
}

// ------------------------------------------------------------------ noise

/**
 * The spread of a quantity when re-measured on an unchanged state. Observe
 * records on a head already landed are exactly that; until there are any, the
 * measure's declared noise stands, and with neither the band is unknown.
 */
export function noiseBand(records: Record[], measure: string, declared?: number, version?: number): number | null {
  const byHead = new Map<Hash, number[]>();
  for (const r of records) {
    if (!r.head || (r.kind !== "land" && r.kind !== "override" && r.kind !== "observe")) continue;
    const result = r.results.find((x) => matches(x.measure, measure, version ?? latestVersion(records, measure)) && x.value !== undefined);
    if (!result) continue;
    const list = byHead.get(r.head) ?? [];
    list.push(result.value!);
    byHead.set(r.head, list);
  }
  const spreads = [...byHead.values()].filter((v) => v.length > 1).map((v) => Math.max(...v) - Math.min(...v));
  return spreads.length ? median(spreads) : declared ?? null;
}

// ---------------------------------------------------------------- ratchet

export type Proposal = {
  goal: string;
  measure: string;
  from: Threshold;
  to: Threshold;
  band: number;
  /** The landed records whose smoothed values justify it. */
  evidence: Hash[];
};

/**
 * The ratchet proposes, a person accepts. When the smoothed value has stayed
 * stricter than the hold by more than the noise band for the whole window, the
 * bound may move toward the target, to the smoothed value minus the band.
 * Nothing reacts inside the band, so with no band known nothing reacts at all.
 */
export function ratchet(goal: Goal, records: Record[], options: { window?: number } = {}): Proposal | null {
  const m = goal.measure;
  if (!goal.hold || !isThreshold(goal.hold) || goal.target === undefined || m?.kind !== "quantity") return null;
  const window = options.window ?? 5;
  const points = trajectory(series(records, m.from, { version: m.version })).slice(-window);
  if (points.length < window) return null;

  const band = noiseBand(records, m.from, m.noise, m.version);
  if (band === null) return null;
  const direction = directionOf(goal);
  const bound = direction === "up" ? goal.hold.min : goal.hold.max;
  if (bound === undefined) return null;

  const clear = points.every((p) => (direction === "up" ? p.value - bound : bound - p.value) > band);
  if (!clear) return null;

  const last = points.at(-1)!.value;
  const proposed = direction === "up" ? Math.min(goal.target, last - band) : Math.max(goal.target, last + band);
  if (direction === "up" ? proposed <= bound : proposed >= bound) return null;

  const to: Threshold = { ...goal.hold, ...(direction === "up" ? { min: proposed } : { max: proposed }) };
  return { goal: goal.id, measure: m.from, from: goal.hold, to, band, evidence: points.map((p) => p.record) };
}

const days = (iso: string): number => new Date(iso).getTime() / 86_400_000;
