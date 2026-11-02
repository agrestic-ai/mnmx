import { goal } from "@agrestic/engine";
import { review } from "./review.ts";

export default goal({
  id: "records",
  statement:
    "One record type serves as certificate, audit log, rationale store and time series. A record names its previous record " +
    "(the chain is the ledger), its kind (claim, checkpoint, land, reject, override, observe, judgment), request id, goal, " +
    "the workspace head after a land, the lock it was checked against, the actor, the accountable person it acts on behalf of " +
    "(required for every agent), the goals it serves, why, the hashes of the attested inputs it read, every measure's result, and a signature. " +
    "Signing uses short-lived identity-bound keys, so agents hold no long-lived secrets; the engine co-signs every record it lands. " +
    "The accountable identity for an agent must resolve to a person through the harness's trusted identity information; a nonempty name alone " +
    "does not establish that, and another agent, a runner, or an unknown identity is refused before any mutation. " +
    "A chain can be verified end to end: every previous link and both signatures must agree, and missing, reordered, duplicated or altered records " +
    "are detected. Every append, including a batch, preserves one unbroken chain per goal. " +
    "Certified means the head has a passing record whose lock matches today's resolution; a tightened bound makes the head visibly stale, " +
    "and re-checking the unchanged head (an observe record) can clear it without inventing a change. A head whose record at today's lock fails is " +
    "failing; a head landed by an unresolved override is overridden; a head with no record is uncertified. Audit is a query over chains." +
    " Every record names the engine that co-signed it, and the engine verifies every link and both signatures of a chain against the trust ring before believing it; once verified, a moved tip costs only the new records, verified as an extension of the old tip, and a chain that no longer extends it is an error. A chain that does not verify is an error, never a view. The trust ring, the harness's set of identities with public keys, is the only authority on who exists: an accountable person absent from it is refused. A reject record carries every block it reported, including those no measure produced, so a replay by request id returns them.",
  owner: "op:kyle",
  serves: ["code.story"],
  ...review,
});
