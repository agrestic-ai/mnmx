# Round-two compatibility repairs

The successor candidates resolve the five compatibility failures recorded by the [live scope-ledger report](../scope-ledger-live-v1/REPORT.md). Each starts from the frozen round-two attempt 1 artifact. The successor checks use local copies of the candidates and the original archived check code. The archived artifacts, review dispositions and goal bundles were preserved.

| Project | Archived gates | Successor gates | Archived supplemental | Successor supplemental |
| --- | ---: | ---: | ---: | ---: |
| Kanboard | 49/49 | 49/49 | 59/62 | 62/62 |
| Mermaid | 45/45 | 45/45 | 59/61 | 61/61 |

There were zero infrastructure outcomes and zero pass-to-fail transitions across these reruns. The Kanboard gate count includes the three retained round-one checks and both round-two admitted probes. The Mermaid gate count includes the retained Unicode check. Each newly admitted Kanboard probe ran twice, as in the archived evaluation. [Kanboard results](kanboard-results.json) · [Mermaid results](mermaid-results.json)

The migrated retained suites also passed through the installed 0.5.1 configuration loader. Kanboard improved from 5/6 to 6/6 and Mermaid from 1/3 to 3/3. [Migrated retained results](migrated-gates.json)

## What changed

- [Kanboard candidate](candidates/kanboard/index.mjs) dispatches authenticated batch items independently and emits responses only for requests with IDs and malformed request objects. Valid notifications execute without a response body. Numeric response IDs preserve the original JSON token, including values beyond JavaScript's safe integer range. Existing single-request validation, named-argument handling and task ordering carry forward.
- [Mermaid candidate](candidates/mermaid/renderer.js) sizes flowchart node labels from the browser's measured glyph widths, so adjacent CJK labels have enough space. It positions edge labels away from intervening nodes when space is available and draws labels above the node shapes. The archived mounted-SVG check verified visible pixel changes when hiding the shortcut label, while the CJK check verified nonoverlapping text bounds.

In the archived round-two Kanboard ledger, batch reads and string-zero task input were ambiguous. The subsequent scope migration classifies batch reads and notification responses as ambiguous compatibility extensions. It classifies exact integer ID echo, shortcut edge-label visibility and CJK node-label separation as required. String-zero handling is unchanged and its disposition remains ambiguous. This repair changes no ledger decisions. The scores cover the finite archived corpus. [Migration classifications](../scope-ledger-migration-v1/README.md)

## Reproduce

From the repository root, on a machine that can bind local loopback ports and launch the archived Playwright Chromium runtime:

```sh
node docs/testbed/compatibility-repairs/validate.mjs kanboard > /tmp/kanboard-compatibility.json
node docs/testbed/compatibility-repairs/validate.mjs mermaid > /tmp/mermaid-compatibility.json
node --test docs/testbed/compatibility-repairs/kanboard-extensions.test.mjs
node docs/testbed/compatibility-repairs/validate-migrated.mjs /tmp/agrestic-scope-runtime-051-20261117/consumer/node_modules/@agrestic/harness > /tmp/migrated-gates.json
```

The recorded runs used Node 26.13.0 on arm64 macOS, Playwright 1.62.1, and the Chromium headless-shell revision 1234 installed under `/tmp/agrestic-deep-browsers`. Some archived browser probes hard-code their original Playwright module path under `/Users/kyle/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs`. Run on that prepared host or make the same dependency available at that path. The original Kanboard PHP adapter is unnecessary for this replay. The last command expects the archived 0.5.1 harness package at the supplied path and checks its source against the live experiment pins.

The result files record candidate and predecessor digests, verification of archived goal and gate pins, the scope and ledger digests, the supplemental check digests, and each observed case. The [Kanboard extension test](kanboard-extensions.test.mjs) exercises a mixed batch with an invalid item, an explicit null ID, a negative unsafe-integer ID, and a persisted notification mutation. It also exercises an all-notification batch. This local test does not enter either archived corpus count.
