# Open-source test beds with inherited goal context

This versioned cohort replaces the goal structure for future runs of the 20 library slices and Redis, ripgrep and Excalidraw. It preserves the historical bundles and run manifests. The five synthetic deep test beds are outside this open-source migration.

Each bundle now has a charter, ordered compatibility/clarity priorities, one explicitly delegated implementation context, and a project-specific scoped focus that serves compatibility. Existing behavioral goals inherit that context. All original measured requirements are protected by the charter; every acceptance entry remains required. No subjective goal is presented as mechanically certified. No dependency sequence or automatic completion is invented.

`migration.json` records the original bundle hashes, retained acceptance IDs, source evidence-map locations and per-project rationale. This is a structural refinement of the existing documented compatibility slices, not a new audit of upstream HEAD. Behavioral statements, exclusions and acceptance cases remain unchanged. Historical baseline evidence belongs to the original slices; this migration does not claim fresh reconstruction or convergence.

Future live and large cohort preparation uses these bundles. Existing prepared series keep their pinned copies and must not be redirected. The generic loop and replay gates read `submission.json`, validate the complete graph and explicit guidance-only node list, retain acceptance coverage checks, and place aggregate work under the specified context parent. Measurement artifacts include the resolved context.

Validation: `node --conditions=agrestic-source --test scripts/testbed/context-bundles.test.mjs`. This checks all bundle graphs, original-file hashes, exact retention of behavioral requirements, protected resolution, explicit delegation, and actual acceptance evidence gating. Full original baseline executions and new agent reconstructions are not part of this structural migration.
