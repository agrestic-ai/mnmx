# mermaid version 3 inputs

The goals are byte-identical to version 2. No new specification is added for already explicit failures. Prior rationale and upstream provenance are preserved in `prior-v2-*` and `evidence/prior-v2/`; upstream source archives remain in the unchanged earlier series.

Visible regression seeds: 1 admitted reviewer probes from version 2, copied byte-for-byte and registered under stable `retained-review-*` IDs. `checks/retained-probes.json` records hashes, exact original admissions and source findings. The wrapper runs each unchanged executable through the public candidate interface; nonzero execution, malformed result or infrastructure failure becomes infrastructure, never product success. These tests are evaluator-only and are not in the builder goal bundle.

Mermaid uses the separately validated rendered-marker and loop-label calibration as its new frozen suite. The source overlay is `standalone-5-v2/comparison/calibration/mermaid-rendered-markers/checks`; its case ID revisions are preserved. Neither old scores nor old inputs are rewritten.

The parent configures the new live reviewer adapter and runtime before launch. Baselines are saved under `evidence/`. Kanboard case19 remains an expected original defect under the intended all-stored-task ordering invariant. No live build was launched during input preparation.
