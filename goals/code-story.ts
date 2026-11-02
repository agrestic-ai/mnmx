import { agent, goal } from "@agrestic/engine";
import { review } from "./review.ts";

/** The aspire-goal everything serves. It is judged, never gated. */
export default goal({
  id: "code.story",
  statement:
    "The code tells a story and unfolds to show the thought process behind its organization. Modules are focused; performance arises from " +
    "the correct abstraction and simplicity, never at the cost of readability and elegance. Nothing is in the package that distracts from its essence.",
  owner: "op:kyle",
  judge: agent({
    model: "claude-fable-5-1",
    prompt: "./judges/code-story.md",
    scale: { 1: "A pile of files", 2: "Organized but opaque", 3: "Readable module by module", 4: "The order of modules is the argument", 5: "Reads like the design doc" },
  }),
  ...review,
});
