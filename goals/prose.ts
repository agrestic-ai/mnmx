import { crispAnalyticalAmericanEnglish } from "@mnmx/engine/stdlib";
import { goal } from "./define.ts";
import reviewer from "./judges/code-reviewer.ts";

const standard = crispAnalyticalAmericanEnglish(reviewer, "./judges/crisp-analytical-american-english.md");
export default goal({
  ...standard,
  statement: `${standard.statement} Apply this goal to the README introduction, public website copy, and CLI help, including generated documentation.`,
  serves: ["recoverable"],
});
