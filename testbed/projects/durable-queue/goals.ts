import { readFileSync } from "node:fs";
import { demonstratedGoal } from "@agrestic/engine/stdlib";

export default {
  goals: [demonstratedGoal({
    id: "durable-queue-core",
    statement: readFileSync(new URL("goals/README.md", import.meta.url), "utf8"),
    owner: "op:kyle",
    nextReview: { on: "replay-evaluated" },
    acceptance: {
      priority: "Stable priority and FIFO ordering across multiple claims/acks.",
      dedup: "Duplicate IDs in pending and terminal states are immutable.",
      retry: "Retries honor logical deadline and increment attempts.",
      dead: "Attempt exhaustion produces dead state without future work.",
      lease: "Lease expiry requeues with delay and invalidates old tokens.",
      stale: "Token guarded completion cannot change a later running attempt.",
      cancel: "Cancellation is pending-only and terminal.",
      restart: "Reopen retains running tokens, finished results and ordering.",
      isolation: "Input, inspect and list JSON values are detached.",
      stats: "Counts and missing records reflect mixed lifecycle states.",
    },
  })],
};
