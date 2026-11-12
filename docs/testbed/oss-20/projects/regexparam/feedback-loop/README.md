# Regexparam: executed feedback-assisted repair

The reference harness repaired the preserved cycle-2 failed build in **one repair**
without changing goals or acceptance probes. A fresh `gpt-6.1-terra` agent consumed
the live request; a separate `gpt-6.1-sol` agent independently reviewed and reran
the repaired artifact. This is feedback-assisted work, not another goals-only
reconstruction. The original benchmark's failed result remains intact.

| Observation | Preserved build / attempt 0 | Repaired build / attempt 1 |
| --- | --- | --- |
| Independent stable cases | 10 pass, 1 fail | 11 pass |
| Independent extra cases | 3 pass | 3 pass |
| `regexparam-C10` | fail | pass |
| Other 13 case IDs | pass | pass |
| Agrestic `Engine.check` | fail | pass |

The failing call is `inject('/a/:id/:opt?/*', {})`. Before: `'/a/:id/'`.
After: `'/a/:id'`. The repair distinguishes omitted dynamic segments from literal
empty segments, so explicitly written trailing slashes still survive. It adds a
local regression test; acceptance still comes from the unchanged independent
suites, not that builder-authored test.

## Compare the artifacts

- [Original failed source](../iteration-2/frozen/index.js)
- [Frozen failed attempt](run-1/attempt-0/candidate/index.js)
- [Frozen repaired source](run-1/attempt-1/candidate/index.js)
- [Exact repair diff](repair.diff)
- [Generated repair request](run-1/handoff-1/REQUEST.md)
- [Before/after case movement and hashes](comparison.json)
- [Loop trajectory](run-1/driver.json)
- [Failed measurement](run-1/attempt-0/measurement.json) and [passing measurement](run-1/attempt-1/measurement.json)
- [Sol's independent review](independent-review.md)

`original-preservation.json` was recorded before running the loop. All 31 files
in the original iteration-2 directory, including its failed archive and report,
remain byte-identical. The current project goal bundle and the frozen cycle-2
goals also remain byte-identical. Both probe programs and case sets were copied
unchanged and are hash-checked throughout execution.

## Reproduce

From the repository root:

```sh
npm run testbed:regexparam-loop
```

The command creates a fresh output directory and re-executes the full fail →
repair → pass trajectory. It uses `recorded-repair.json`, the actual Terra-produced
file changes, as a deterministic builder adapter. It does not invoke a new model.
The saved `command-replay/driver.json` and `command-replay.log` record an executed
command-mode reproduction in addition to the live agent-handoff run.

To use a live builder, see [the reference harness guide](../../../../feedback-loop.md).
The saved `config.json` records the actual run paths; choose a new output path
before invoking it again, since previous run directories are never overwritten.
The harness writes a request and waits for an external coordinator to dispatch
an agent and supply its bound response.

The repair was made only in a separate workspace. Original project sources were
not replaced, and this follow-up does not change historical goals-only scores.
