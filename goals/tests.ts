import { goal } from "./define.ts";

export default goal({
  id: "build.tests",
  statement:
    "npm test runs a suite that exercises the engine end to end, every test passes, and every test that demonstrates an acceptance entry " +
    "names exactly one entry that exists. The suite is how every goal's acceptance entries are demonstrated.",
  hold: { max: 0 },
  measure: {
    from: "artifact:tests",
    version: 3,
    unit: "faults",
    value: (t: { ok: boolean; failed: number; mistagged: string[] }) => (t.ok ? t.failed : Math.max(1, t.failed)) + t.mistagged.length,
  },
  acceptance: {
    "names-entries":
      "A test names the acceptance entry it demonstrates in its title as goal#entry, for example claims#lock. A trusted runner counts an entry " +
      "demonstrated when a passing test names it, and attests that per goal for the goal's demonstrated measure.",
    "one-entry":
      "A test names at most one entry. A title naming two or more, or naming an entry that does not exist, demonstrates nothing and counts as a fault.",
    behavior: "Tests demonstrate the required behavior, including refusals and unchanged state after failure, rather than only counting successful calls.",
    "real-git": "The git store is exercised against a real repository, not a mock of git.",
  },
  serves: ["recoverable", "tests.faithful"],
});
