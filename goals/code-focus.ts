import { goal } from "./define.ts";
import codeReviewer from "./judges/code-reviewer.ts";

export default goal({
  id: "code.focus",
  critique: "Trace a plausible change from its caller to its tests. Where would a maintainer have the most difficulty predicting its effects, and what would make those effects easier to verify?",
  statement:
    "Responsibilities and dependencies let a maintainer reason about a plausible behavior change, identify the contracts it affects and verify that unrelated guarantees still hold. Boundaries support change without requiring speculative extension machinery.",
  acceptance: {
    change: "For a representative change grounded in an existing workflow or known need, a maintainer can locate the decisions to change, identify affected callers and state invariants, and explain the expected effects. Change impact is judged by reasoning burden and coupling, not by a fixed number of files touched.",
    verification: "The affected boundaries have a practical verification path, including relevant failures or recovery. Necessary coordination is understandable; new abstractions are justified by actual responsibilities or known variation rather than hypothetical future features.",
  },
  serves: ["code.story"],
  judge: codeReviewer,
  criteria: {
    prompt: "./judges/code-focus.md",
    scale: { 1: "A plausible change has effects that cannot be reliably reasoned about", 2: "Common changes require navigating unrelated concerns with unclear verification", 3: "Change impact is mostly understandable but material coupling or verification gaps remain", 4: "Responsibilities make representative changes easy to reason about and verify with limited concerns", 5: "A maintainer can explain a plausible change's affected contracts, implementation boundaries and verification path" },
  },
});
