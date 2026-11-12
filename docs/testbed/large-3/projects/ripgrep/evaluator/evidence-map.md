# Evidence and feature inventory

Target: ripgrep release 14.1.1, commit 4649aa9700619f94cf9c66876e9549d83420e16c. Source identities, archive/binary hashes and per-slice hashes are in provenance.json. Upstream is dual MIT OR Unlicense; licenses retained under source/.

| Acceptance entry | Explicit/observed upstream evidence | Visible cases | Heldout cases |
|---|---|---|---|
| core | Cargo package description; misc.rs L1–175 basic regex/search tests | V01–02 | H01–02 |
| filters | misc.rs L110–175 inverted_line_numbers, case_insensitive, word, line | V03–05 | H03–05 |
| patterns | misc.rs L1–175 regex/literal search contracts; upstream CLI help | V06–07 | H06–07 |
| output | misc.rs L375–425 count/count_matches; feature.rs L210–250 file/count modes | V08–11 | H08–11 |
| context | misc.rs L448–535 before/after/combined context | V12 | H12 |
| walk | Cargo package description and original integration suite ignore tests; synthetic probes | V13–14 | H13–14 |
| streams | feature.rs L60–82 f7_stdin; binary.rs L1–95 binary detection; UTF-8 synthetic probes | V15–16 | H15–16 |
| exits | upstream command status helpers and integration tests; synthetic invalid regex/options/path probes | V17–18 | H17–18 |

Confidence: executed for this bounded slice. No unresolved conflicts. Explicit scope excludes PCRE, performance and other features enumerated in bundle README. This is not a claim to cover every upstream option or every acceptance sentence independently.

Direct upstream execution: the unchanged `cargo test --locked --test integration` ran all 298 upstream integration tests successfully (upstream-tests.log). The source tree was downloaded and built in /tmp, never supplied to a reconstruction builder. Earlier `cargo test --locked --test integration word -- --nocapture` also passed its 3 selected tests.

Candidate suites: 18 registered visible and 18 structurally distinct heldout cases are evaluator-authored synthetic scenarios adapting public behavior demonstrated by upstream tests, not direct executions of Rust tests against candidates. Grouped rows contain related additional assertions, each checked and logged. Fixed expectations were authored explicitly; they are not generated dynamically by running the original. Original and candidate use the exact same fixtures/argv/expected bytes; only launcher changes.

Probe corrections during bootstrap: replaced mistaken grep aliases -h/-L with actual rg -I/--files-without-match; explicit . traversal preserves ./; --sort path disables nondeterministic traversal but explicit operand order stays supplied. These evaluator assumptions were corrected before freeze, not encoded as baseline defects.
