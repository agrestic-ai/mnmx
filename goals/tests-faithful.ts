import { testsFaithful } from "@mnmx/engine/stdlib";
import { goal } from "./define.ts";
import codeReviewer from "./judges/code-reviewer.ts";

export default goal({
  ...testsFaithful(codeReviewer, "./judges/tests-faithful.md"),
  critique: "Which important behavior could regress while its tests stayed green? Trace a specific case and identify the smallest check that would detect it.",
  serves: ["recoverable"],
});
