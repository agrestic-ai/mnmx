import { demonstrated, goal } from "./define.ts";

export default goal({
  id: "claims",
  statement: "A claim reserves part of a goal's work for one actor until it lands, is released or expires, and records progress so another run can resume it.",
  hold: { max: 0 }, // every acceptance entry is demonstrated by a passing test
  measure: demonstrated,
  acceptance: {
    names: "A claim names the goal it serves, its scope, an estimate and the observation it expects to change.",
    dependencies: "New claims require every explicit prerequisite to be finished in the loaded definitions. An unsatisfied prerequisite refuses the claim before preparation or writes, naming every unfinished prerequisite and state. Reopening a prerequisite keeps existing claims available for checkpoint and release, but they cannot authorize a new landing until prerequisites finish again. Satisfied prerequisites do not override the requirement that only active goals take claims.",
    lock: "A claim is a lock: the first claimant holds it. In git it is a ref under refs/claims/<goal>/<scope> that fails to create if it exists, and a claim that cannot be won writes nothing to the store.",
    checkpoints: "Checkpoints record progress so another run can resume without the first conversation. Only the holder of a live claim may checkpoint it.",
    release: "The holder may release a claim and anyone may release an expired one, keeping its checkpoints; release deletes the ref with a check that it has not changed. Nothing from an unfinished claim lands.",
    completes: "A land that names its claim's scope completes the claim and releases it.",
    "must-hold": "A submit that names a scope must hold that claim: held by another actor, expired, or absent is a recorded rejection saying which.",
    expiry: "At or after expiry a claim no longer authorizes checkpoints or lands, even while its ref exists; the actor releases it and claims again.",
    serialized: "A claim is checked in the same write that lands the work under it, so a claim released and taken by another actor while a submit is measuring is never completed by that submit.",
    "expiry-boundary": "A land authorized before its claim expires may commit after; a land authorized after expiry is rejected.",
    "ref-scopes": "Claim scopes are single git ref components, with no slash, refused otherwise before anything is written.",
  },
  serves: ["atomic", "attributed"],
});
