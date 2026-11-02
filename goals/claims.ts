import { goal } from "@agrestic/engine";
import { review } from "./review.ts";

export default goal({
  id: "claims",
  statement:
    "Work is planned as a claim, carried out privately, and landed as a submit. Nothing partial ever reaches a workspace, " +
    "and unfinished work is never thrown away either. A claim names the goal it serves, its scope, an estimate and the observation it expects " +
    "to change. A claim is a lock: the first claimant holds it (in git, a ref under refs/claims/<goal>/<scope> that fails to create if it exists); " +
    "checkpoints record progress so another run can resume without the first conversation; the holder may release a claim, anyone may release an " +
    "expired one, and release deletes the ref with a check that it has not changed; nothing from an unfinished claim lands. A land that names its " +
    "claim's scope completes the claim and releases it. Estimates against outcomes teach the system to size work.",
  owner: "op:kyle",
  serves: ["code.story"],
  ...review,
});
