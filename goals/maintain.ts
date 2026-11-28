import { maintainProjectGoals } from "@mnmx/engine/stdlib";
import { goal } from "./define.ts";

export default goal({
  ...maintainProjectGoals(),
  serves: ["goal.loops"],
});
