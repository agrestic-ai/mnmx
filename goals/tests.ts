import { goal } from "./define.ts";

export default goal({
  id: "build.tests",
  statement:
    "npm test runs a passing suite that collectively demonstrates the engine's acceptance requirements, including important end-to-end workflows and failure behavior. Coverage claims refer to acceptance entries that exist.",
  hold: { max: 0 },
  measure: {
    from: "artifact:tests",
    version: 4,
    unit: "faults",
    value: (t: { ok: boolean; failed: number; mistagged: string[] }) => (t.ok ? t.failed : Math.max(1, t.failed)) + t.mistagged.length,
  },
  acceptance: {
    "names-entries":
      "For the repository runner, tests reference acceptance entries in their titles as goal#entry, for example claims#lock. Passing references are attested per goal for the demonstrated measure; this attribution is distinct from review of the suite's actual coverage.",
    traceability:
      "Tests may reference multiple existing entries, and multiple tests may collectively demonstrate one entry. Untagged supporting tests are allowed. References to entries that do not exist are reported as faults.",
    behavior: "Tests demonstrate the required behavior, including refusals and unchanged state after failure, rather than only counting successful calls.",
    "real-git": "The git store is exercised against a real repository, not a mock of git.",
  },
  serves: ["recoverable", "tests.faithful"],
});
