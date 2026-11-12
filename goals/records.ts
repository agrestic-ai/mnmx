import { demonstrated, goal } from "./define.ts";

export default goal({
  id: "records",
  statement: "One record type serves as certificate, audit log, rationale store and time series, on one signed and verified chain per goal.",
  hold: { max: 0 }, // every acceptance entry is demonstrated by a passing test
  measure: demonstrated,
  acceptance: {
    context: "Context-enabled goals record immutable signed context snapshots including scoped objective intent, delegation provenance and a separate context hash. Priority edits change context identity without changing obligation certification; replay preserves the original snapshot. Older records without context remain readable.",
    shape: "A record names its previous record (the chain is the ledger), its kind (claim, checkpoint, land, reject, override, observe, judgment), request id, goal, the workspace head after a land, the lock it was checked against, the actor, the accountable person it acts on behalf of (required for every agent), the goals it serves, why, the hashes of the attested inputs it read, every measure's result, and a signature.",
    signing: "Every record is signed by its actor and co-signed by the engine that appends it, and names that engine. Keys are bound to an identity, so an agent can use one per session and hold no long-lived secret.",
    "trust-ring": "The trust ring, the harness's identities and public keys, is the only authority on who exists. An agent's accountable identity must be a person in it; another agent, a runner, an unknown identity or a person outside the ring is refused before anything is written.",
    "chain-verified": "A chain can be verified end to end: every previous link and both signatures must agree, and missing, reordered, duplicated or altered records are detected. Every append, including a batch, preserves one unbroken chain per goal.",
    "verify-on-read": "The engine verifies every link and both signatures of a chain against the trust ring before believing it. Once verified, a moved tip costs only the new records, verified as an extension of the old tip, and a chain that no longer extends it is an error. A chain that does not verify is an error, never a view.",
    certified: "Certified means the head has a passing record whose lock matches today's resolution. A tightened bound makes the head visibly stale, and re-checking the unchanged head (an observe record) can clear it without inventing a change.",
    states: "A head whose record at today's lock fails is failing; a head landed by an unresolved override is overridden; a head with no record is uncertified.",
    audit: "Who acted, for whom, on which goal, under which lock and why can be answered from the chains alone, with no other source.",
    "reject-blocks": "A reject record carries every block it reported, including those no measure produced, so a replay by request id returns them.",
    dependencies: "Successful claims and submission outcomes (land, override and reject) for goals with prerequisites carry signed dependencies metadata: the explicit prerequisite ids and states evaluated under that operation's definition snapshot. Metadata is validated, detached and frozen with the record, and tampering fails verification. It is omitted for goals without prerequisites; historical records without it remain valid and are not rewritten.",
  },
  serves: ["recoverable", "attributed", "compliance.monitored"],
});
