# Redis iteration 3 independent evaluation plan

This plan uses the iteration 3 goals bundle and the evaluator-only v3 suite. It precedes access to the candidate, builder report, and current measurements.

- Verify the complete bundle against its input manifest. Verify the reconstruction archive digest and use a clean extracted copy for probes. Check the v3 suite identity and compare its recorded 49 cases with executed results and the pinned Redis 7.2.6 baseline.
- Exercise the declared Node entry point over loopback RESP2 with isolated temporary state, explicit port and directory, and a fresh process after SIGTERM when probing persistence. Review every result across visible, heldout and independent splits. Reproduce each non-pass with the same case or a minimal sequence and check exact RESP2 types and post-failure state.
- Verify the v3 queued UNWATCH case in both uncontended and watched-change scenarios. Review signed 64-bit arithmetic, large PTTL under PX and PEXPIRE, and the single logical time inside EXEC under an intervening workload. Check that these cases are actually executed.
- Probe watch invalidation around a no-op mutation, binary key aliases, and SAVE/EXEC ordering if the registered suite leaves gaps. Use pinned reference execution where available. Classify integer or transaction contract violations separately from cases whose expected semantics the bounded goals leave undecided, including signed absolute deadline overflow and unlisted command forms.
- Record per-case status and goal entry, the comparable baseline result, reproduction evidence, and any scope assumptions. Report clarity observations separately from measured compatibility.
