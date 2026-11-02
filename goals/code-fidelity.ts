import { agent, goal } from "@agrestic/engine";
import { review } from "./review.ts";

export default goal({
  id: "code.fidelity",
  statement:
    "The code's structure is the design's structure: one module per concept in the design (goal, graph and resolution, attested inputs, " +
    "measurement, records, stores, claims, submit, read, series, signals, judges, engine), named for it, with nothing the design does not name.",
  owner: "op:kyle",
  serves: ["code.story"],
  judge: agent({
    model: "claude-fable-5-1",
    prompt: "./judges/code-fidelity.md",
    scale: { 1: "The design's concepts are not findable in the file list", 2: "Some concepts have modules; others are scattered or merged", 3: "Most concepts map to a module; a few are merged or missing", 4: "Every concept maps; one or two extra or split modules", 5: "The file list is the design's table of contents" },
  }),
  ...review,
});
