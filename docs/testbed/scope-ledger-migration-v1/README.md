# Reviewer browser access and scope migration

The next Kanboard and Mermaid configurations inherit the round-two final ledgers and all previously admitted probes. The migration adds three visible acceptance gates. All five differences have a decision linked to the historical probe hash and goal entry. The ledger exports can be imported directly. [Kanboard ledger](kanboard-ledger.json) · [Mermaid ledger](mermaid-ledger.json) · [Decision rationales and probe pins](mappings.json)

| Project and expectation | Goal entry | Disposition | Round-two final observation |
| --- | --- | --- | --- |
| Kanboard batch reads | authentication | Ambiguous, existing expectation | Two valid reads in one array produced a single error |
| Kanboard notification | authentication | Ambiguous, distinct from batch | Omitting the request ID still produced a response body |
| Kanboard integer ID echo | authentication | Required | The response rounded 9007199254740993 down to 9007199254740992 |
| Mermaid shortcut edge label | branches | Required, existing expectation | Hiding the shortcut label changed no painted pixels |
| Mermaid sibling CJK labels | direction | Required | Character ranges of the two 24-character labels intersected |

The round-two final Kanboard passes five of six retained gates. Three expectations remain ambiguous, including the inherited string-zero task input. The final Mermaid passes one of three retained gates. Its ledger has zero unresolved binding decisions. The earlier nonbinding observation about the sequence-loop diagnostic remains in its history. Both historical round-two runs retain their original acceptance records. [Installed configuration replay](config-replay.json)

## Using the configurations

From the repository root, prepare each project in a new directory. Each generated config works with the 0.5.1 standalone harness and references this checkout. The preparation command prints the retained gate IDs and unresolved expectation IDs.

```sh
node docs/testbed/scope-ledger-migration-v1/migration.mjs kanboard /tmp/kanboard-migrated
node docs/testbed/scope-ledger-migration-v1/migration.mjs mermaid /tmp/mermaid-migrated
```

The Mermaid reviewer command now wraps the existing independent review and scope-adjudication adapter. Before starting a reviewer, the outer process launches Chromium and measures a known visible label on the original. A preflight failure leaves the review retryable. During either initial review or evidence correction, the reviewer can submit new diagrams from its sandbox through the command in `request.browserEvaluator`. The outer process evaluates only the two supplied targets and treats the diagram and labels as data. The builder receives its usual request.

For paint, supply one unique label per diagram. For separation, supply two labels in a `labels` array. Every request includes a positive control and a sample. For example:

```json
{
  "control": {"diagram":"flowchart LR\nA[Start] -->|Yes| B[Done]","label":"Yes"},
  "sample": {"diagram":"flowchart LR\nA[Start] --> B[Middle]\nB --> C[Done]\nA -->|Yes| C","label":"Yes"}
}
```

The client returns original and candidate measurements and saves the matching standalone probe under the requested filename. A positive paint result means that at least some text paint contributed pixels. The separation measurement tests intersections between individual character ranges with a one-pixel tolerance. Ambiguous text lookup, failed controls and unavailable browsers yield evidence errors. The existing harness independently repeats any submitted explicit probe before admission. The evaluator uses the calibrated local Chromium installation by default. Set `TESTBED_PLAYWRIGHT_MODULE` and `PLAYWRIGHT_BROWSERS_PATH` to use another installation for reviewer measurements. The retained historical programs still use their pinned local paths.

## Verification

* The five pinned diagnostic programs ran twice on each applicable target, covering both originals and all eight archived artifacts. All 50 results matched the archived outcomes, with zero infrastructure outcomes. Both originals passed every applicable probe. Only Mermaid round one's repaired candidate passed the CJK case among the four generated Mermaid artifacts. [Per-target observations and identities](archive-replay.json)
* A deterministic reviewer used the same client command exposed during review and evidence correction. It submitted two diagrams with controls on each archived Mermaid build, read the browser results, and returned standalone programs. Independent executions reproduced every outcome. This exercised Chromium, the file handoff and the generated programs without commissioning new model reviews. [Browser measurements](browser-replay.json)
* Both generated configs loaded through the installed 0.5.1 harness. Their configured retained suites ran against the two archived final candidates. All earlier retained gates passed, and the three new gates exposed the recorded differences. [Configured suite output](config-replay.json)

To reproduce on the archive's calibrated host, run the following with permission for local Chromium and loopback. The first command verifies the Kanboard runtime and archive digests and expands the pinned original into a fresh scratch directory. The last command takes the installed harness package directory as its argument.

```sh
node docs/testbed/scope-ledger-migration-v1/verify.mjs
node docs/testbed/scope-ledger-migration-v1/browser-replay.mjs
node docs/testbed/scope-ledger-migration-v1/config-replay.mjs /path/to/node_modules/@agrestic/harness
```
