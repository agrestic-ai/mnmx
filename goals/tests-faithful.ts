import { goal } from "./define.ts";
import codeReviewer from "./judges/code-reviewer.ts";

/** Coverage attribution is useful only when the suite provides credible behavioral evidence. */
export default goal({
  id: "tests.faithful",
  statement: "Automated feedback makes the stated behavioral contracts checkable and changes easy to verify. The test suite collectively provides credible evidence for the behavior users rely on, including state transitions, failure guarantees and meaningful regressions.",
  acceptance: {
    clauses: "Taken together, tests cover the stated behavior and important refusals, boundaries and recovery guarantees. Different tests may cover different clauses of one entry, and one test may support several entries; traceability does not imply that each test proves the whole entry.",
    "valid-refusals": "A claimed refusal test reaches the condition it intends to exercise. An unrelated setup or validation failure is not evidence for that condition; suitable fixtures, controls or focused assertions make the reason clear.",
    "causal-evidence": "Assertions check meaningful observable outcomes and relevant state after failure. Evidence is chosen proportionately to risk; mutation testing and other fault injection can reveal gaps but are optional techniques, not required for every test or clause. Material coverage limitations are disclosed without claiming exhaustive proof.",
    clarity: "A reader can identify the scenario, relevant starting state, action and promised outcome of a test, including what failure would mean for the contract. Tests protect observable behavior rather than mirroring implementation steps; types and other automated checks complement tests where they provide relevant evidence.",
  },
  serves: ["recoverable"],
  judge: codeReviewer,
  criteria: {
    prompt: "./judges/tests-faithful.md",
    scale: { 1: "Automated checks give little intelligible evidence of required behavior", 2: "Important contracts or failure guarantees lack credible verification", 3: "Core behavior is checkable but material evidence or scenario-clarity gaps remain", 4: "Clear scenarios credibly verify important contracts and failure boundaries with limited gaps", 5: "Understandable, risk-appropriate feedback makes meaningful behavior changes verifiable with no identified material gaps" },
  },
});
