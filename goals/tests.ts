import { buildTests } from "@agrestic/engine/stdlib";
import { goal } from "./define.ts";

export default goal({
  ...buildTests({ validateTags: true }),
  statement:
    "npm test runs a passing suite that collectively demonstrates the engine's acceptance requirements, including important end-to-end workflows and failure behavior. Coverage claims refer to acceptance entries that exist.",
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
