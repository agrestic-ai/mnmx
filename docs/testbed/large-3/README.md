# Redis, ripgrep and Excalidraw compatibility reconstruction

This series uses pinned real originals and their public interfaces. It is a bounded compatibility experiment, not full upstream conformance. Initial builders receive only frozen requirements; they may use general-purpose dependencies but cannot embed, proxy, spawn or wrap the target implementation.

Redis uses real RESP2 and redis-cli clients. Five unchanged Redis 7.2.6 Tcl test bodies also run against each candidate TCP server. Their external test harness is explicitly adapted to avoid unrelated FLUSHALL/FUNCTION/INFO setup; the patch and monitored command trace are retained. ripgrep uses actual CLI arguments, stdout bytes and exit codes. The original's full 298-test integration run establishes its baseline; candidate checks adapt public scenarios rather than pretending those Rust tests directly execute against Node candidates. Excalidraw uses actual browser workflows and compatible scene import/export; assertions must not require source-level similarity or arbitrary styling.

Each project has one fresh Terra build and at most two feedback-assisted Terra repairs, each independently reviewed by a fresh Sol agent. Every goal and visible/heldout case is fixed before building. Both splits must first pass against the pinned original and cover every acceptance entry. Heldout checks run only after all live phases end, against every frozen attempt; their results are never repair feedback. Sol may use additional independent probes within the fixed scope, citing exact acceptance text and explaining exclusions.

## Harness repairs made before this series

- Environment preflight checks temporary filesystem access, local listening, Redis client/Tcl tooling, and Chromium before dispatch.
- Explicit probe infrastructure failures preserve artifacts and raw evidence, then stop without scheduling a repair or fabricating an Engine.check measurement.
- Every handoff includes the exact response schema and a validation/submission helper. Invalid responses receive a bounded append-only correction slot, not an overwritten response or another artifact attempt.
- Build/repair workspaces freeze when a submitted response needs protocol correction; an agent cannot alter code under the guise of fixing JSON.
- Historical reporting verifies archived executed driver sources, allowing the current harness to evolve without invalidating intact older evidence.

Run local HTTP/browser evaluations with sufficient local execution permissions. Infrastructure failures are not behavioral failures. Shared-filesystem isolation is instruction-based, not a sandbox, and model dispatch provenance is established by the coordinator's actual tool calls/journal rather than response JSON alone.

```sh
npm run testbed:large -- prepare docs/testbed/large-3/series-1
npm run testbed:large -- run docs/testbed/large-3/series-1
# A coordinator must dispatch the live tool agents; Node does not invoke a provider.
npm run testbed:large -- pending docs/testbed/large-3/series-1
# After all live phases end:
npm run testbed:large -- heldout docs/testbed/large-3/series-1
npm run testbed:large -- seal docs/testbed/large-3/series-1
npm run testbed:large -- report docs/testbed/large-3/series-1
```

Keep temporary original builds/client tools available during execution; each project's provenance documents how to reproduce them. Never reuse an existing output directory or edit a sealed attempt. Reproduction runs use new directories. Registered-case movements, independently reviewed fixes, protocol corrections and infrastructure errors are separate outcomes.
