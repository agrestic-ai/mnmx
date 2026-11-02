import { goal } from "@agrestic/engine";
import { review } from "./review.ts";

export default goal({
  id: "headless",
  statement:
    "Agrestic is headless. It does not run agents, schedule work or choose what to work on: external harnesses do, " +
    "through three calls, read, check and submit. One harness can tend many goals and many harnesses can share one; " +
    "a goal's history outlives any agent session. There is no internal agent runner, scheduler, CLI or server in the package.",
  owner: "op:kyle",
  serves: ["code.story"],
  ...review,
});
