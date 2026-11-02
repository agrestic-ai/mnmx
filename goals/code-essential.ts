import { goal } from "@agrestic/engine";
import codeReviewer from "./judges/code-reviewer.ts";
import { review } from "./review.ts";

export default goal({
  id: "code.essential",
  statement:
    "Nothing is in the package that the design does not need, and nothing is said twice: every exported helper is used wherever its logic appears, " +
    "no function or module exists without a caller or a reason, and no behavior is reconstructed from strings that a type could carry.",
  owner: "op:kyle",
  serves: ["code.story"],
  judge: codeReviewer,
  criteria: {
    prompt: "./judges/code-essential.md",
    scale: { 1: "Widespread duplication and dead code", 2: "Several helpers bypassed or unused, some dead modules", 3: "A few bypassed helpers or dead exports", 4: "One or two blemishes", 5: "Nothing extra and nothing said twice" },
  },
  ...review,
});
