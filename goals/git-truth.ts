import { goal } from "@agrestic/engine";
import { review } from "./review.ts";

export default goal({
  id: "git.truth",
  statement:
    "Git is the only source of truth. Each goal's records live on its own ref, refs/records/<goal>, as commits, so busy goals never contend. " +
    "Landing is a compare-and-swap ref update. Any database is only an index rebuilt from git. The engine reaches git through a store " +
    "interface whose every write is one of: append a record if the chain has not moved, create a claim ref if absent or delete it if unchanged, " +
    "move a workspace head if it is still where it was checked. A workspace is a branch; a change is a commit; carrying a change onto a moved head " +
    "uses merge-tree. A git-backed store exists and is exercised against a real repository, meant for a bare or server-side repo since it moves " +
    "refs without touching a working tree; an in-memory store with the same guarantees exists for tests, where a state is a set of files and a " +
    "change is a patch.",
  owner: "op:kyle",
  serves: ["code.story"],
  ...review,
});
