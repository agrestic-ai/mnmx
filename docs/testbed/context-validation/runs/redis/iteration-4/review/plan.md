# Independent review plan

Prepared from the revised bundle and Redis v4 suite before opening any reconstruction output or receiving a frozen artifact.

1. Verify the three bundle files, every pinned suite file, and the frozen archive against their recorded SHA-256 values. Compare the archive payload to the frozen runnable tree. Inspect declared dependencies and entry points for standalone Node implementation and record the protocol's shared-filesystem isolation limit.
2. Read the full 53-case measurement against the pinned Redis 7.2.6 baseline, which passes all 53 rows. Check every registered acceptance entry for a valid measurement and reconcile failures, including launch or local loopback errors. Independently reproduce any assertion failures.
3. Independently run the four version-4 shutdown rows twice with new data directories. Check acknowledgments, orderly SIGTERM with an active connection, successful relaunch from the same directory, persistence without SAVE, newer writes and deletions after SAVE, binary strings/hashes/lists/sets, and deadlines that continue to elapse while the server is down.
4. Separately test the explicit SAVE acknowledgment guarantee. Copy the data directory immediately after SAVE returns OK while the original server is still running, make subsequent writes to the original, and load the copied directory in a fresh process. Inspect data types, a deletion, and binary values from the acknowledged SAVE. Use the original binary only as a separate evaluator control.
5. Preserve raw per-case observations and report the requirements tested, reproducible failures, measurement limits, and verdict based on the frozen candidate. Supplemental checks stay outside the pinned 53 rows.
