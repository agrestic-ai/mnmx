import { demonstratedGoal } from "./define.ts";

export default demonstratedGoal({
  id: "git.truth",
  statement: "Git is the only source of truth: records, claims and workspaces are refs, and any database is only an index rebuilt from git.",
  acceptance: {
    "record-refs": "Each goal's records live on its own ref, refs/records/<goal>, as commits, so busy goals never contend.",
    write: "The engine reaches git through a store interface. Its one mutation is a write: a set of compare-and-swap updates applied together or not at all, every comparison checked before anything moves; in git it is one update-ref transaction.",
    updates: "A write's updates are: append a record if the chain has not moved, create a claim ref if absent or delete it if unchanged, and move a workspace head if it is still where it was checked.",
    "one-append": "A write holds at most one append per chain, so two records both claiming the old tip are never accepted. Either store rejects an invalid write without changing any chain, claim or workspace head, and competing writes from the same tip have only one winner.",
    candidate: "A workspace is a branch and a change is a commit; carrying a change onto a moved head uses merge-tree. The candidate is a function of head, base and change alone, never of the clock, so the state a runner attested is the state submit lands.",
    "git-store": "A git-backed store runs the engine end to end against a real repository. It moves refs without touching a working tree.",
    "memory-store": "An in-memory store, where a state is a set of files and a change is a patch, obeys the same integrity and atomicity guarantees as the git store.",
    "inputs-kept": "Admitted attested inputs are kept in the store by signed-envelope address, in the same write as the record that read them, and can be read back by that address.",
  },
  serves: ["recoverable", "atomic"],
});
