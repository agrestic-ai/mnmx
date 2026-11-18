# Live scope-ledger Sol adapter

`node review-with-scope.mjs PROJECT REQUEST.json` is a command adapter for the
installed 0.5.1 harness. It accepts Kanboard and Mermaid ledger-enabled requests.
The adjacent `../projects/PROJECT/original/public-reference.json` supplies public
launch instructions. No models are dispatched merely by importing the pure
`scope-policy.mjs` module or running its tests.

Each invocation launches two fresh live `gpt-6.1-sol` Codex CLI sessions: an
executing candidate reviewer and a separate read-only scope adjudicator. The
first may run public-reference and candidate probes with local network/browser
access. The second reads fixed goals and supplied evidence, including the FULL
ledger, but does not execute probes or inspect implementation source. Both see
ledger instructions. No reviewed revision is authorized.

Both roles use response schemas. The adjudicator returns one classification and
complete stable expectation mapping per proposal, plus one explicit audit row per
prior expectation (including when no new findings exist). Audit rows bind the
latest decision ID and label reaffirmation, reconsideration, diagnostic correction
or insufficient observation. The audit is evaluator-only evidence, not a new
requirement, a claimed executed check or an amendment to scope history.

The adapter preserves model prompts, launch arguments, raw JSONL/stderr, requested
model and actual provider session IDs, proposal/scope responses and the final
harness response. `scope-history-audit.json` binds the input ledger serialization
hash. Classification/mapping output comes from live Sol; deterministic glue only
validates correspondence and maps classification vocabulary. It does not silently
force old ambiguity to explicit or vice versa. The installed harness performs
scope-conflict quarantine, repeated original/candidate probe validation and
immutable ledger updates.

`scope-policy.test.mjs` has five tests covering immutable history, propagation of
reconsideration, nonbinding probe assumptions, complete identity-bound audit even
with no findings, inconsistent decisions and the model schema. These are adapter
tests, not live-model proof. No model calls were made during adapter preparation.

Limitations remain: the models must map semantically equivalent expectations;
exact identity checks do not solve arbitrary paraphrases. A history audit may
truthfully report `not-tested`. No naturally occurring reversal can be claimed
unless live evidence actually proposes and the harness quarantines it.
