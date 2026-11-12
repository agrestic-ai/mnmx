import { describe, it } from "node:test";
import assert from "node:assert/strict";
import type { Goal, Measure } from "./goal.ts";
import type { Record } from "./record.ts";
import { agreement } from "./judge.ts";
import { forecast, gap, noiseBand, ratchet, series, trajectory, velocity } from "./series.ts";
import { median, theilSen } from "./stats.ts";
import { chain, COVERAGE } from "./testing/fixture.ts";

const KEY = { from: COVERAGE.from, version: 2, unit: "%" };
const day = (n: number) => new Date(Date.UTC(2026, 10, 1 + n)).toISOString();

/** A landed record with one coverage value; the bits series reads. */
function land(n: number, value: number, kind: "land" | "reject" | "override" | "observe" = "land", head = `h${n}`): Record {
  const base: Omit<Extract<Record, { kind: "land" | "observe" }>, "kind"> = {
    prev: null,
    requestId: `r${n}-${kind}`,
    goal: "checkout",
    head,
    lock: "lock",
    actor: "op:ana",
    onBehalfOf: "op:ana",
    engine: "engine:test",
    serves: [],
    why: "",
    inputs: [],
    results: [{ goal: "coverage", measure: KEY, verdict: "pass", value, bound: { min: 85 } }],
    at: day(n),
    signature: "",
    cosign: "",
  };
  return kind === "override"
    ? { ...base, kind, override: { holds: ["coverage"], reason: "fixture", expires: day(n + 3), repair: "repair" } }
    : { ...base, kind };
}

/** A judgment record: a score by `judge` (an identity with its revision, or an operator) of one subject. */
function judged(n: number, judge: string, score: number, subject = "h0"): Record {
  const against = { statement: "Tests catch regressions.", acceptance: {}, criteria: { prompt: "./rubric.md", scale: { 1: "no", 5: "yes" } } };
  return { ...land(n, 0), kind: "judgment", requestId: `j${n}-${judge}`, goal: "tests.trustworthy", results: [], judgment: { judge, subject, score, against } };
}

describe("series", () => {
  it("reads landed values in time order and skips rejections [series#views]", () => {
    const records = [land(0, 86), land(1, 50, "reject"), land(2, 88), land(3, 90, "override")];
    assert.deepEqual(series(records, COVERAGE.from).map((p) => p.value), [86, 88, 90]);
    assert.deepEqual(series(records, COVERAGE.from, { version: 1 }), []);
    assert.deepEqual(series(records, COVERAGE.from, { window: { since: day(2) } }).map((p) => p.value), [88, 90]);
  });

  it("reads only its own measure's results [series#measure-only]", () => {
    const withOthers = (n: number, value: number): Record => {
      const r = land(n, value);
      const other = (from: string, version: number, unit: string) => ({ goal: "other", measure: { from, version, unit }, verdict: "pass" as const, value: 999, bound: {} });
      return { ...r, results: [other(COVERAGE.from, 2, "lines"), other(`${COVERAGE.from}.branches`, 2, "%"), other("artifact:coverage", 2, "%"), other(COVERAGE.from, 1, "%"), ...r.results] };
    };
    const records = [withOthers(0, 86), judged(1, "test-reviewer@abc", 5), withOthers(2, 88)];
    assert.deepEqual(series(records, COVERAGE.from, { version: 2, unit: "%" }).map((p) => p.value), [86, 88]);
    assert.deepEqual(series(records, COVERAGE.from, { version: 2, unit: "lines" }).map((p) => p.value), [999, 999], "one input under two units is two measures");
    assert.deepEqual(series(records, COVERAGE.from, { unit: "%" }).map((p) => p.value), [86, 88], "the latest version, without the older one");
    assert.equal(noiseBand([...records, { ...withOthers(3, 87), kind: "observe", head: "h0" }], COVERAGE.from, undefined, { unit: "%" }), 1);
  });

  it("refuses ambiguous units in trajectories and noise instead of pooling them [series#measure-only]", () => {
    const percent = land(0, 86);
    const lines = land(1, 900, "observe", "h0");
    lines.results[0]!.measure = { ...KEY, unit: "lines" };
    for (const options of [{}, { version: 2 }]) {
      assert.throws(() => series([percent, lines], COVERAGE.from, options), /ambiguous unit/);
      assert.throws(() => noiseBand([percent, lines], COVERAGE.from, undefined, options), /ambiguous unit/);
    }
    assert.equal(noiseBand([percent, lines], COVERAGE.from, undefined, { unit: "%" }), null);
    const unitless = land(2, 7);
    unitless.results[0]!.measure = { from: COVERAGE.from, version: 2 };
    assert.deepEqual(series([percent, unitless], COVERAGE.from, { unit: "" }).map((p) => p.value), [7]);
  });

  it("never pools two revisions of one judge [series#judge-revisions]", () => {
    const records = [
      judged(0, "test-reviewer@rev1", 1, "h0"),
      judged(1, "op:ana", 1, "h0"),
      judged(2, "test-reviewer@rev1", 1, "h1"),
      judged(3, "test-reviewer@rev2", 5, "h1"),
      judged(4, "op:ana", 5, "h1"),
      judged(5, "test-reviewer@rev2", 5, "h2"),
    ];
    assert.deepEqual(series(records, "judgment", { judge: "test-reviewer@rev1" }).map((p) => p.value), [1, 1]);
    assert.deepEqual(trajectory(series(records, "judgment", { judge: "test-reviewer@rev2" })).map((p) => p.value), [5, 5], "smoothing never reaches into another revision");
    assert.deepEqual(series(records, "judgment", { judge: "test-reviewer" }), [], "an identity names its revision");
    assert.deepEqual(agreement(records, "test-reviewer@rev1", 0), { judge: "test-reviewer@rev1", n: 2, withJudge: 0.5, amongOperators: null });
    assert.deepEqual(agreement(records, "test-reviewer@rev2", 0), { judge: "test-reviewer@rev2", n: 1, withJudge: 1, amongOperators: null });
  });

  it("smooths, signs velocity by direction, and reports gaps [series#views]", () => {
    const points = series([land(0, 86), land(7, 100, "land"), land(14, 88), land(21, 89), land(28, 90), land(35, 91)], COVERAGE.from);
    const smoothed = trajectory(points, 3);
    assert.deepEqual(smoothed.map((p) => p.value), [86, 93, 88, 89, 89, 90]);
    const up = velocity(smoothed, "up")!;
    assert.ok(up.perWeek > 0);
    assert.equal(velocity(smoothed, "down")!.perWeek, -up.perWeek);
    assert.equal(gap(smoothed, 95, "up"), 5);
    assert.equal(gap(smoothed, 95, "down"), 0);
  });

  it("calls a noisy slope flat and forecasts a range or nothing [series#trends]", () => {
    const noisy = trajectory(series([land(0, 86), land(7, 90), land(14, 85), land(21, 91), land(28, 86), land(35, 90)], COVERAGE.from), 1);
    const v = velocity(noisy, "up")!;
    assert.ok(v.flat);
    assert.equal(forecast(5, v, new Date(day(35))), null);

    const steady = trajectory(series([80, 81.5, 82, 83.5, 84, 85.5, 86, 87.5].map((v, w) => land(w * 7, v)), COVERAGE.from), 1);
    const sv = velocity(steady, "up")!;
    assert.ok(!sv.flat);
    const range = forecast(gap(steady, 95, "up"), sv, new Date(day(49)))!;
    assert.ok(range.from < range.to, "a range, never one date");
    assert.ok(range.from > new Date(day(49)));

    const exact = trajectory(series([0, 1, 2, 3, 4, 5, 6, 7].map((w) => land(w * 7, 80 + w)), COVERAGE.from), 1);
    assert.equal(forecast(gap(exact, 95, "up"), velocity(exact, "up"), new Date(day(49))), null, "an interval with no width gives no forecast rather than a date");
  });

  it("omits forecasts at the target and ranges that collapse to one timestamp [series#trends]", () => {
    const v = { perWeek: 1.5, ci: [1, 2] as [number, number], flat: false, n: 8 };
    assert.equal(forecast(0, v, new Date(day(0))), null);
    assert.equal(forecast(1e-15, v, new Date(day(0))), null);
    assert.equal(forecast(Number.MAX_VALUE, v, new Date(day(0))), null);
    const range = forecast(5, v, new Date(day(0)))!;
    assert.ok(range.from < range.to);
  });

  it("measures noise as the spread of re-measurements on one head [series#noise]", () => {
    const records = [land(0, 86, "land", "h0"), land(1, 88, "observe", "h0"), land(2, 87, "observe", "h0"), land(3, 90, "land", "h3")];
    assert.equal(noiseBand(records, COVERAGE.from, 0.5), 2);
    assert.equal(noiseBand([land(0, 86)], COVERAGE.from, 0.5), 0.5, "declared noise stands until measured");
  });

  const banded = () => {
    const unbanded = chain().find((g) => g.id === "coverage")!;
    return { unbanded, coverage: { ...unbanded, measure: { ...unbanded.measure!, noise: 1 } as Measure } as Goal };
  };
  const clear = [86, 90, 91, 91, 92, 92].map((v, i) => land(i, v));

  it("proposes a ratchet only when the whole window clears the band, and moves nothing itself [series#ratchet]", () => {
    const { coverage } = banded();
    const p = ratchet(coverage, clear)!;
    assert.ok(p);
    assert.deepEqual(p.from, { min: 85 });
    assert.deepEqual(p.to, { min: 91 }, "the smoothed value minus the band, toward the target");
    assert.equal(p.band, 1);
    assert.equal(p.evidence.length, 5);
    assert.deepEqual(coverage.hold, { min: 85 }, "a proposal is not a change");

    const touching = [86, 85, 85, 91, 92, 92].map((v, i) => land(i, v));
    assert.equal(ratchet(coverage, touching), null, "one smoothed point on the bound stops it");
    const noisy = [...clear, land(6, 95, "observe", "h5"), land(7, 83, "observe", "h5")];
    assert.equal(ratchet(coverage, noisy), null, "a wide band swallows the margin");
    assert.equal(ratchet(coverage, clear.slice(0, 4)), null, "fewer points than the window");
  });

  it("reacts to nothing while the band is unknown [series#unknown-band]", () => {
    const { unbanded } = banded();
    assert.equal(noiseBand(clear, COVERAGE.from), null);
    assert.equal(ratchet(unbanded, clear), null, "however many lands clear the bound");
    const remeasured = [...clear, land(6, 92, "observe", "h5")];
    assert.equal(noiseBand(remeasured, COVERAGE.from), 0);
    assert.ok(ratchet(unbanded, [...remeasured, land(7, 93), land(8, 93), land(9, 93)]), "a re-measured head makes the band known");
  });
});

describe("stats", () => {
  it("computes medians and a Theil–Sen fit with an interval [series#trends]", () => {
    assert.equal(median([3, 1, 2]), 2);
    assert.equal(median([4, 1, 3, 2]), 2.5);
    const fit = theilSen([0, 1, 2, 3, 4, 5].map((x) => ({ x, y: 2 * x + 1 })))!;
    assert.equal(fit.slope, 2);
    assert.deepEqual(fit.ci, [2, 2]);
    assert.equal(theilSen([{ x: 0, y: 0 }, { x: 1, y: 1 }]), null);
  });
});
