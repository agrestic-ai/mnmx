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
    "Certified means the head has a passing record whose lock matches today's resolution; a tightened bound makes the head visibly stale, " +
    "and re-checking the unchanged head (an observe record) can clear it without inventing a change. A head whose record at today's lock fails is " +
    "failing; a head landed by an unresolved override is overridden; a head with no record is uncertified. Audit is a query over chains.",
  owner: "op:kyle",
  serves: ["code.story"],
  ...review,
});
