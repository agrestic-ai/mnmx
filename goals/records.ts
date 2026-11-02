import { demonstrated, goal } from "./define.ts";

export default goal({
  id: "records",
  statement: "One record type serves as certificate, audit log, rationale store and time series, on one signed and verified chain per goal.",
  hold: { max: 1 }, // acceptance entries no passing test names yet
  target: 0,
  measure: demonstrated,
  acceptance: {
    shape: "A record names its previous record (the chain is the ledger), its kind (claim, checkpoint, land, reject, override, observe, judgment), request id, goal, the workspace head after a land, the lock it was checked against, the actor, the accountable person it acts on behalf of (required for every agent), the goals it serves, why, the hashes of the attested inputs it read, every measure's result, and a signature.",
    signing: "Signing uses short-lived identity-bound keys, so agents hold no long-lived secrets. The engine co-signs every record it appends, and every record names the engine that co-signed it.",
    "trust-ring": "The trust ring, the harness's set of identities with public keys, is the only authority on who exists. The accountable identity for an agent must resolve to a person in it; a nonempty name alone does not establish that, and another agent, a runner, an unknown identity or a person absent from the ring is refused before any mutation.",
    "chain-verified": "A chain can be verified end to end: every previous link and both signatures must agree, and missing, reordered, duplicated or altered records are detected. Every append, including a batch, preserves one unbroken chain per goal.",
    "verify-on-read": "The engine verifies every link and both signatures of a chain against the trust ring before believing it. Once verified, a moved tip costs only the new records, verified as an extension of the old tip, and a chain that no longer extends it is an error. A chain that does not verify is an error, never a view.",
    certified: "Certified means the head has a passing record whose lock matches today's resolution. A tightened bound makes the head visibly stale, and re-checking the unchanged head (an observe record) can clear it without inventing a change.",
    states: "A head whose record at today's lock fails is failing; a head landed by an unresolved override is overridden; a head with no record is uncertified.",
    audit: "Audit is a query over chains.",
    "reject-blocks": "A reject record carries every block it reported, including those no measure produced, so a replay by request id returns them.",
  },
  serves: ["recoverable", "attributed", "compliance.monitored"],
});
