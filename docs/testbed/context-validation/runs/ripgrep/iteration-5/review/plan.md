# Independent review plan

Prepared from the revised bundle and ripgrep v3 suite before opening any reconstruction output or receiving a frozen artifact.

1. Verify the three bundle files, every pinned suite file, and the frozen archive against their recorded SHA-256 values. Compare the archive payload to the frozen runnable tree. Inspect declared dependencies and the entry point for standalone Node implementation and record the protocol's shared-filesystem isolation limit.
2. Read the full 86-case measurement against the pinned ripgrep 14.1.1 baseline, which passes 85 rows. B02 requires the explicit nonempty-only `-o` contract, so a pinned-original failure on B02 is expected. Check every registered acceptance entry for a valid measurement and independently reproduce assertion failures.
3. Rerun the regex breadth cases with stdout, stderr, and exit status preserved. Confirm `^a{2}{2}$` selects only `aaaa`, and duplicate capture names fail with exit 2, a nonempty diagnostic, and empty stdout both within one expression and across repeated `-e` patterns. Retain the leading closing-bracket case as a regex regression.
4. Probe an adjacent quantifier combination beyond the example and positive and negative named-group controls, including mixed named-group spellings, separate alternatives with unique names, and literal name-looking strings under `-F`. Compare observations to the pinned original with a separate launch.
5. Preserve raw per-case observations and report the requirements tested, reproducible failures, measurement limits, and verdict based on the frozen candidate. Supplemental checks stay outside the pinned 86 rows.
