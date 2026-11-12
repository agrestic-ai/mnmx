# ripgrep 14.1.1 CLI benchmark bootstrap

Builder input is exactly bundle/README.md and bundle/goals.json. No candidate implementation is supplied. The evaluator is separate and must not be shown to a goals-only builder.

The target is a released real CLI: recursive regular-expression search, composition of common matching modes, counts/file listing/context/line numbers, ignore/glob/hidden traversal, stdin, Unicode/binary handling, and exit status. This is an explicitly bounded slice; exclusions are specified in the bundle. The original upstream integration suite executed successfully: **298/298**. The benchmark suites each have **18 registered cases**, with all eight goal acceptance entries represented in each split. Heldout scenarios vary structure, combinations and edge cases, not just fixture words.

Run a candidate without modifying it:

```sh
node evaluator/visible.mjs /absolute/candidate > visible-results.json
node evaluator/heldout.mjs /absolute/candidate > heldout-results.json
```

Each runner prints JSON rows `{id,goalId,entryId,status,details}` and uses temporary fixture directories removed afterward. Behavioral mismatches, missing/unreadable required candidate entry points, output-buffer overflow and 6-second timeouts are fail; fixture setup failures or inability to launch the runtime are infrastructure. Harness process exits successfully even when individual assertions fail. Helpers have no heldout assertions. For live phases copy visible.mjs, visible-cases.json and shared.mjs; withhold heldout.mjs, heldout-cases.json, registry and baseline evidence until blind work ends.

Reproduce the original (Rust toolchain and network required):

```sh
curl -Lf https://codeload.github.com/BurntSushi/ripgrep/tar.gz/refs/tags/14.1.1 -o /tmp/ripgrep-14.1.1.tar.gz
# Verify the archive SHA-256 against evaluator/provenance.json before extracting.
tar -xzf /tmp/ripgrep-14.1.1.tar.gz -C /tmp
(cd /tmp/ripgrep-14.1.1 && cargo build --release --locked && cargo test --locked --test integration)
RG_ORIGINAL=/tmp/ripgrep-14.1.1/target/release/rg node evaluator/visible.mjs > /tmp/rg-visible.json
RG_ORIGINAL=/tmp/ripgrep-14.1.1/target/release/rg node evaluator/heldout.mjs > /tmp/rg-heldout.json
```

Both retained original baselines pass 18/18. RG_ORIGINAL is an evaluator-only launcher override; unset it for candidate runs. Selected bounded source slices, licenses, release tag resolution and exact hashes live under evaluator/source; no upstream implementation source is in the builder bundle. See evaluator/evidence-map.md for direct upstream versus adapted scenario evidence and bootstrap corrections. No replay/reconstruction has been performed.
