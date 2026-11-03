import { goal } from "./define.ts";

/**
 * Code that explains itself, so the work can be re-justified from what is
 * there. It is judged through the five narrower goals that serve it
 * (narrative, essential, focus, fidelity, cost): one judge asked about several
 * qualities at once reports only the weakest.
 */
export default goal({
  id: "code.story",
  statement:
    "The code tells the design's story: read in order, its modules explain why each piece exists; each is focused and named for the design; " +
    "nothing is extra or said twice; and its speed comes from the right structure, never at the cost of readability.",
  serves: ["recoverable"],
});
