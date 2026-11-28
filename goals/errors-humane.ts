import { errorsHumane } from "@mnmx/engine/stdlib";
import { goal } from "./define.ts";
import reviewer from "./judges/code-reviewer.ts";

const standard = errorsHumane(reviewer, "./judges/errors-humane.md");
export default goal({
  ...standard,
  critique: "Trace a CLI failure a new user could encounter. What information would they need to recover, and where does the current message leave them guessing?",
  statement: `For user-facing mnmx CLI errors: ${standard.statement}`,
  serves: ["recoverable"],
});
