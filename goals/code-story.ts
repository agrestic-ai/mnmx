import { goal } from "./define.ts";

/**
 * Code that explains itself, so the work can be re-justified from what is
 * there. It is judged through the four narrower goals that serve it
 * (narrative, essential, focus, fidelity): one judge asked about several
 * qualities at once reports only the weakest.
 */
export default goal({
  id: "code.story",
  statement:
    "The code tells a story and unfolds to show the thought process behind its organization. Modules are focused; performance arises from " +
    "the correct abstraction and simplicity, never at the cost of readability and elegance. Nothing is in the package that distracts from its essence.",
  serves: ["recoverable"],
});
