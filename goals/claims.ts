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
    "claim's scope completes the claim and releases it. Expiry ends authority to checkpoint or land using the claim, even if its ref has not " +
    "yet been released; at or after expiry the old claim cannot authorize that work. The actor must release and acquire a new live claim before " +
    "landing under that scope. Claim ownership and expiry are checked at a serialized authorization point while the transaction holds the " +
    "relevant record, claim and workspace ref locks (or equivalent memory-store serialization), before committing any mutation. " +
    "The checked claim must remain protected against replacement through commit. Expiry before authorization rejects the transaction; " +
    "after successful authorization, commit completion may cross expiry. A check before acquiring those locks is insufficient. " +
    "Estimates against outcomes teach the system to size work." +
    " A submit that names a scope must hold that claim: held by another actor, expired, or absent is a recorded rejection saying which, and check previews the same block. Only the holder of a live claim may checkpoint it. Claim scopes are single git ref components, with no slash, refused otherwise before anything is written, and a claim that cannot be won writes nothing to the store.",
  owner: "op:kyle",
  serves: ["code.story"],
  ...review,
});
