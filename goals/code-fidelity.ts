import { goal } from "./define.ts";
import codeReviewer from "./judges/code-reviewer.ts";

export default goal({
  id: "code.fidelity",
  statement:
    "The code's structure is the design's structure: each concept in the design (goal, graph and resolution, attested inputs, measurement, " +
    "records and signing, stores, claims, submit, read, series, signals, judges, engine) has a module named for it. Any other module is a helper " +
    "that concept modules use, says so in its header, and carries no concept of its own.",
  serves: ["code.story"],
  judge: codeReviewer,
  criteria: {
    prompt: "./judges/code-fidelity.md",
    scale: { 1: "The design's concepts are not findable in the file list", 2: "Some concepts have modules; others are scattered or merged", 3: "Most concepts map to a module; a few are merged, missing or hidden in a helper", 4: "Every concept maps; one helper is unexplained or carries a concept", 5: "The file list is the design's table of contents, plus helpers that say whom they serve" },
  },
});
