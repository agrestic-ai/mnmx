import { goal } from "./define.ts";
import codeReviewer from "./judges/code-reviewer.ts";

export default goal({
  id: "code.fidelity",
  statement:
    "Domain concepts, contracts and state transitions are explicit enough to explain what must hold before and after an operation, including refusal and recovery. The implementation preserves those semantics, regardless of module layout or naming choices.",
  acceptance: {
    contracts: "Important operations make their relevant preconditions, authorized actors, valid states, successful outcomes and failure guarantees discoverable through types, code, documentation or tests. Where applicable, explain atomicity, retries, concurrency and the source of authoritative state; do not impose irrelevant contract categories on every helper.",
    traceability: "A maintainer can trace a stated guarantee to the decision and state transition that enforce it, and identify the evidence that checks it. Ambiguity or a mismatch between a stated contract and implementation is reported rather than resolved by assuming the current code is correct.",
  },
  serves: ["code.story"],
  judge: codeReviewer,
  criteria: {
    prompt: "./judges/code-fidelity.md",
    scale: { 1: "Important contracts or state transitions are missing or misleading", 2: "Several guarantees depend on hidden assumptions or unclear state rules", 3: "Core contracts are traceable but material boundaries remain ambiguous", 4: "Important contracts and state transitions are explicit with limited traceability gaps", 5: "A maintainer can trace the relevant preconditions, outcomes and failure guarantees to their enforcement and evidence" },
  },
});
