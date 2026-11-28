import { defineVisualLanguage, mnmxVisualLanguage, visualLanguageGoal } from "@mnmx/engine/stdlib";
import { goal } from "./define.ts";
import reviewer from "./judges/code-reviewer.ts";

const homepage = defineVisualLanguage({
  extends: mnmxVisualLanguage,
  id: "design.mnmx.homepage",
  name: "mnmx homepage",
  rules: {
    material: "Frame the goal hierarchy with Dark Emperador marble. Look for irregular fragments of espresso and tobacco brown crossed by branching cream and caramel veins. Keep the surrounding limestone canvas quiet.",
    hierarchy: "At desktop and phone widths, a reader can trace the short-term goals back to the long-term goal they serve, then identify an eval for one of them. Use solid paper cards for the goals. Captions, connectors and the eval remain legible across the lightest veins and when the texture is unavailable.",
  },
});

export default goal({
  ...visualLanguageGoal(homepage, reviewer, "./judges/visual-language.md"),
  statement: "The mnmx homepage expresses the shared visual language and makes the goal hierarchy easy to follow.",
  serves: ["recoverable"],
});
