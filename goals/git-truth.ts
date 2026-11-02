import { goal } from "@agrestic/engine";
import { review } from "./review.ts";

export default goal({
  id: "git.truth",
  statement:
    "Git is the only source of truth. Each goal's records live on its own ref, refs/records/<goal>, as commits, so busy goals never contend. " +
    "Landing is a compare-and-swap ref update. Any database is only an index rebuilt from git. The engine reaches git through a store " +
    "interface whose every write is one of: append a record if the chain has not moved, create a claim ref if absent or delete it if unchanged, " +
    "move a workspace head if it is still where it was checked. A workspace is a branch; a change is a commit; carrying a change onto a moved head " +
    "uses merge-tree. The candidate is a function of head, base and change alone, never of the clock, so the state a runner attested is the state submit lands. A git-backed store exists and is exercised against a real repository, meant for a bare or server-side repo since it moves " +
    "refs without touching a working tree; an in-memory store with the same guarantees exists for tests, where a state is a set of files and a " +
    "change is a patch. Those writes may be grouped in one atomic transaction, with all comparisons validated before any mutation. " +
    "Within a batch, each appended record must extend the immediately preceding record on its goal's chain, including earlier records in " +
    "that batch; two records both claiming the old tip must never be accepted. An implementation may instead refuse multiple appends to one " +
    "chain in a batch. Either store rejects an invalid batch without changing any chain, claim or workspace head, and competing transactions " +
    "from the same tip have only one winner. The memory store and Git store obey the same observable integrity and atomicity guarantees." +
    " The store's one mutation is a write: a set of those compare-and-swap updates applied together or not at all, every comparison checked before anything moves; in git it is one update-ref transaction. A write holds at most one append per chain. Admitted attested inputs are kept in the store by content hash, in the same write as the record that read them, and can be read back by hash.",
  owner: "op:kyle",
  serves: ["code.story"],
  ...review,
});
