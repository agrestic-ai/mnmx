import { goal } from "./define.ts";

export default goal({
  id: "build.tests",
  statement:
    "npm test runs a suite that exercises the engine end to end, including the git store against a real repository, and every test passes. " +
    "The suite is how every goal's acceptance entries are demonstrated.",
  hold: { max: 0 },
  measure: {
    from: "artifact:tests",
    version: 2,
    unit: "failing",
    value: (t: { ok: boolean; failed: number }) => (t.ok && t.failed === 0 ? 0 : Math.max(1, t.failed)),
  },
  acceptance: {
    "names-entries":
      "A test names each acceptance entry it demonstrates in its title as goal#entry, for example claims#lock. A trusted runner counts an entry " +
      "demonstrated when a passing test names it, and attests that per goal for the goal's demonstrated measure.",
    behavior: "Tests demonstrate the required behavior, including refusals and unchanged state after failure, rather than only counting successful calls.",
    "real-git": "The git store is exercised against a real repository, not a mock of git.",
  },
  serves: ["recoverable"],
});
