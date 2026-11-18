# Repair report

Failure class: the shared label wrapper split long words using UTF-16 code-unit offsets. A supplementary Unicode character straddling a wrap boundary became two unpaired surrogates in separate SVG text elements.

Scope and audit: `mermaid-renderer` / `flow` requires Unicode node labels, including quoted labels; `direction` requires labels up to 80 characters to remain visible. The same wrapper is used by `sequence` participant aliases and by `notes` note and loop labels. `api` and `isolation` cover repeated calls, while `errors` requires malformed flow syntax to reject. The parser retains quoted label content and the escaping function preserves supplementary characters; the defect was in the shared wrapping operation. The wrapper now counts and slices Unicode code points with `Array.from`, preserving surrogate pairs across all its callers.

Executed evidence:

- `/Users/kyle/.nvm/versions/node/v26.13.0/bin/node /Users/kyle/Code/agrestic/docs/testbed/scope-ledger-live-v1/round-2/runs/mermaid/attempts/1/build/execution-0000/workspace/repair-checks/0000-24d16bc7459ab532.mjs /Users/kyle/Code/agrestic/docs/testbed/scope-ledger-live-v1/round-2/runs/mermaid/attempts/1/build/execution-0000/workspace/artifact` — infrastructure failure: Chromium could not launch because Mach service registration was denied by the sandbox. This was the only command in the manifest; no earlier passing checks were listed.
- `node /tmp/mermaid-sibling-check.cjs` — passed: checks supplementary characters at wrapping boundaries in flow rectangle and diamond labels and sequence alias, note, and loop input; checks generated SVG strings for unpaired surrogates, malformed flow rejection, and a successful independent render after rejection.

Limitations: the browser mounting and visual layout check could not be executed in this environment. The sibling check examines generated SVG strings, not browser text layout. Unicode grapheme clusters containing multiple code points may still wrap between code points; preservation of whole grapheme clusters is not established by these checks.
