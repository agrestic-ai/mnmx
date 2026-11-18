import { testsFaithful } from "@agrestic/engine/stdlib";
import { goal } from "./define.ts";
import codeReviewer from "./judges/code-reviewer.ts";

export default goal({
  ...testsFaithful(codeReviewer, "./judges/tests-faithful.md"),
  serves: ["recoverable"],
});
