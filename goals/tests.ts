import { goal } from "@agrestic/engine";
import { review } from "./review.ts";

export default goal({
  id: "build.tests",
  statement: "npm test runs a suite that exercises the engine end to end, including the git store against a real repository, and it passes.",
  owner: "op:kyle",
  hold: { min: 20 },
  target: 40,
  measure: {
    from: "artifact:tests",
    version: 1,
    unit: "passing tests",
    value: (t: { ok: boolean; passed: number; failed: number }) => (t.ok && t.failed === 0 ? t.passed : 0),
  },
  ...review,
});
