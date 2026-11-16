# Repair report

The failure class was ambiguous statement recognition: the sequence message pattern was applied before note and loop patterns, so an arrow and colon in a label could be interpreted as a message and create spurious participants. The parser now recognizes note, loop, and end statements before attempting message syntax; the entire text after a note's first colon is retained as its label.

Scope audited: `mermaid-renderer` / `notes` includes right-of and over notes, loop labels, and visibility of labels up to 80 characters. `mermaid-renderer` / `sequence` includes participant aliases, solid and dashed messages, and message order. `mermaid-renderer` / `isolation` covers independent renders; `errors` covers error handling for its specified malformed inputs. The sequence parser builds its state locally on each render. The change also protects loop labels containing message-like text. No additional grammar is assumed.

Executed evidence from the workspace:

- `node -e 'const m=require("./repair-checks/manifest.json"); const {spawnSync}=require("child_process"); for(const c of m.checks){const r=spawnSync(c.command[0],c.command.slice(1),{encoding:"utf8",timeout:30000}); console.log(c.file, r.status, r.stdout.trim(), r.stderr.trim())}'` — all seven manifest commands exited 0 and reported pass (0000 through 0006).
- `PLAYWRIGHT_BROWSERS_PATH=/tmp/agrestic-deep-browsers node /tmp/sequence-repair-siblings.cjs` — passed four browser checks: over note with dashed-arrow text, right note with arrow and multiple colons, loop label with arrow text and enclosed dashed message, and successful render following an invalid unclosed loop.

These are representative checks, not exhaustive tests of all combinations. The sibling check asserts text preservation and recovery; viewport visibility is covered for the supplied retained note and loop examples by the manifest checks.
