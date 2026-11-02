import { demonstrated, goal } from "./define.ts";

export default goal({
  id: "claims",
  statement: "Work is planned as a claim, carried out privately, and landed as a submit: nothing partial ever reaches a workspace, and unfinished work is never thrown away.",
  hold: { max: 2 }, // acceptance entries no passing test names yet
  target: 0,
  measure: demonstrated,
  acceptance: {
    names: "A claim names the goal it serves, its scope, an estimate and the observation it expects to change.",
    lock: "A claim is a lock: the first claimant holds it. In git it is a ref under refs/claims/<goal>/<scope> that fails to create if it exists, and a claim that cannot be won writes nothing to the store.",
    checkpoints: "Checkpoints record progress so another run can resume without the first conversation. Only the holder of a live claim may checkpoint it.",
    release: "The holder may release a claim and anyone may release an expired one; release deletes the ref with a check that it has not changed. Nothing from an unfinished claim lands.",
    completes: "A land that names its claim's scope completes the claim and releases it.",
    "must-hold": "A submit that names a scope must hold that claim: held by another actor, expired, or absent is a recorded rejection saying which, and check previews the same block.",
    expiry: "Expiry ends authority to checkpoint or land using the claim, even if its ref has not yet been released. At or after expiry the old claim cannot authorize that work; the actor must release it and acquire a new live claim before landing under that scope.",
    serialized: "Claim ownership and expiry are checked at a serialized authorization point while the transaction holds the relevant record, claim and workspace ref locks (or equivalent memory-store serialization), before committing any mutation; a check before acquiring those locks is insufficient. The checked claim must remain protected against replacement through commit.",
    "expiry-boundary": "Expiry before authorization rejects the transaction; after successful authorization, commit completion may cross expiry.",
    "ref-scopes": "Claim scopes are single git ref components, with no slash, refused otherwise before anything is written.",
    sizing: "Estimates against outcomes teach the system to size work.",
  },
  serves: ["atomic", "attributed"],
});
