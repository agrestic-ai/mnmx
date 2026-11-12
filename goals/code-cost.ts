import { goal } from "./define.ts";
import codeReviewer from "./judges/code-reviewer.ts";

export default goal({
  id: "code.cost",
  statement:
    "Routine operations remain efficient as history grows: their work is driven by new or relevant data and required output, " +
    "without repeatedly processing the whole history to recover current state. Optimizations have an evidenced benefit and keep their correctness contracts, maintenance costs and tradeoffs understandable.",
  acceptance: {
    incremental: "After initial verification with unchanged definitions, current-state reads, request replay, preview and single-record writes process new or currently relevant data without rescanning or copying the accumulated verified prefix merely to recover current state.",
    accounting: "Performance evidence considers total operation work on representative workloads and distinguishes cold reconstruction, explicitly requested history output and historical analytics according to their relevant inputs and outputs. Use measurements or analysis appropriate to the claim; no particular benchmark sizes, instrumentation or exact count equality is required.",
    rebuildable: "Derived state, caches and indexes remain subordinate to signed Git truth. Reopening or rebuilding, external appends and definition reloads preserve correct results, and a nonextending verified chain is refused. The invalidation and rebuilding rules are understandable.",
  },
  serves: ["code.story"],
  judge: codeReviewer,
  criteria: {
    prompt: "./judges/code-cost.md",
    scale: { 1: "Routine work repeatedly processes history without need", 2: "Several important operations have avoidable history-dependent costs", 3: "Most operations scale appropriately but a material cost or invalidation concern remains", 4: "Important operations scale appropriately and derived-state rules are clear, with limited concerns", 5: "Evidence supports appropriate scaling and reliable derived state with no identified material concerns" },
  },
});
