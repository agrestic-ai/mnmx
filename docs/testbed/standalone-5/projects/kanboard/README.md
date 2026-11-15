# Kanboard cohort fixture

Pinned original: Kanboard **v1.2.48**, commit `ab7c7f2bf2a7985de9f534425319320b00a99a9b`, MIT. `evidence/pin.json` records source archive and runtime SHA-256; the original archive and MIT license are preserved locally. The annotated release tag was resolved via GitHub's tag-object API, not inferred from a mutable branch.

This is a scoped full-stack reconstruction: JSON-RPC projects, columns, task lifecycle/order, role authorization, durable restart, and browser login/board display. It is not a complete Kanboard replacement. The 16 visible and 16 held-out checks cover all eight acceptance entries in each split. Both splits execute a real server and two Chromium browser workflows; held-out column/movement insertion positions, numeric metadata, credentials and fixture namespaces differ. Browser assertions use accessible labels/buttons and visible text, with no coordinate or screenshot comparison. UI creation, drag/drop, accessibility audits and responsive styling remain untested. WIP limits are metadata, not enforced capacity.

## Reproduce the original baseline

On this macOS arm64 host, run `python3 evidence/prepare-original.py` from this directory. It verifies the preserved source archive, extracts it to `/tmp/agrestic-standalone5-kanboard`, fetches/verifies the pinned portable FrankenPHP runtime if absent, and prints override paths. This is the actual PHP application with SQLite; no mocked API or replacement baseline is used. FrankenPHP's embedded PHP 8.5 emits deprecation notices from upstream Pimple, so the adapter supplies an external php.ini with display_errors disabled; original source remains unchanged.

Run from the Agrestic repository:

```sh
node docs/testbed/standalone-5/projects/kanboard/checks/visible.mjs docs/testbed/standalone-5/projects/kanboard/original-adapter
node docs/testbed/standalone-5/projects/kanboard/checks/heldout.mjs docs/testbed/standalone-5/projects/kanboard/original-adapter
```

Each invocation creates a fresh temporary SQLite/data directory and selects a free loopback port. The persistence case restarts the server against the same directory; cleanup removes only that invocation's temporary directory. Browser runtime defaults to the host's installed Playwright module and `/tmp/agrestic-deep-browsers/chromium_headless_shell-1234`; set `PLAYWRIGHT_MODULE` and `CHROMIUM_PATH` to corresponding installations elsewhere. The pinned FrankenPHP binary is macOS arm64; other hosts need a compatible runtime through `FRANKENPHP` and `KANBOARD_ORIGINAL_ROOT` overrides. Network access is needed only for initial runtime download. Loopback bind and Chromium sandbox execution must be permitted.

Final real-original baselines in `evidence/baseline-visible.json` and `evidence/baseline-heldout.json`: **16/16 + 16/16 pass**. The initial diagnostic probe is preserved in `baseline-initial-probe.json`; its three failures were an evaluator assumption that authorization errors echo the request id. Upstream emits null on these errors, so the contract and runner were corrected before freezing goals or building candidates. The diagnostic probe uses its earlier output shape and is not a harness result.

`goals/` contains only the reconstruction contract. `checks/` contains evaluator code/fixtures. `original-adapter/` launches the immutable reference source installed outside this fixture; it is not included in the builder bundle. `evidence/review-reference.json` describes original-service startup for independent scope-grounded reviews and contains no held-out fixtures.

Missing candidate `index.mjs` or a candidate that cannot start is a behavioral failure. Missing Playwright/Chromium or blocked loopback bindings are infrastructure failures, so the harness must resume after environment repair instead of giving builders misleading repair requests.

## Evidence map

- `app/Api/Procedure/ProjectProcedure.php`, `ColumnProcedure.php`: project/column signatures and metadata.
- `TaskProcedure.php` and task positioning models: task mutation/status and stable IDs/order.
- `UserProcedure.php`, `ProjectPermissionProcedure.php`, API authorization middleware: users and role checks.
- `app/constants.php`: environment-based DATA_DIR and SQLite persistence.
- Actual original browser login and BoardViewController route: form accessibility and shared task/column content.

All paths above refer to the preserved original archive. Behavioral expectations were validated by running that original, not solely inferred from implementation text. Goals do not include source internals or these evidence paths.
