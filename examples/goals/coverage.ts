// The design's first example: one goal that holds, aims and is tracked.
import { goal } from "../../src/index.ts";

export default goal({
  id: "coverage",
  statement: "Changed code is covered by tests.",
  owner: "team:checkout",
  serves: ["tests.trustworthy"],
  governedBy: [{ goal: "ts-style", rev: "v3.2.0" }],
  hold: { min: 85 }, // gates
  target: 95, // tracked; where the ratchet heads
  measure: { version: 2, unit: "%", from: "artifact:coverage.changed", value: (c: { lines: number }) => c.lines },
  nextReview: { at: "2026-12-01T00:00:00.000Z" },
});
