import { goal } from "./define.ts";
import codeReviewer from "./judges/code-reviewer.ts";

/**
 * The demonstrated holds count which entries passing tests name. That count is
 * only worth what the tests are: this goal is judged so that a falling score
 * while build.tests keeps passing shows up as drift.
 */
export default goal({
  id: "tests.faithful",
  statement: "Every test that names an acceptance entry would fail if that entry's condition stopped being true.",
  serves: ["recoverable"],
  judge: codeReviewer,
  criteria: {
    prompt: "./judges/tests-faithful.md",
    scale: { 1: "Most tagged tests would pass with the entry broken", 2: "Many tagged tests check something nearby, not the entry", 3: "Most tests check their entry; several miss a stated condition", 4: "Every test checks its entry; one or two miss part of it", 5: "Breaking any entry's condition fails the test that names it" },
  },
});
