# Evidence map

Pinned original: 3212139c05647ffe3f1b095acd46afa2f5f635dd; see revision.json and original-snapshot.tar.gz.

| Goal | Explicit intent | Observed evidence | Confidence |
|---|---|---|---|
| dlv-core | readme.md API/Usage and package.json entry conventions | index.js; upstream test.js; independent probes.mjs | High for scoped cases after baseline execution |

Source/doc/test inspection establishes API and scope; baseline.json records actual executed observations separately. The original adapter loads the pinned source without its build toolchain; mitt uses Node's stripTypeScriptTypes (type erasure only). No upstream tests or package scripts were executed, no third-party dependencies installed.

Assumptions: modern Node ESM entry conventions intentionally replace historical packaging. Exclusions in feature-inventory.md are deliberate bounded scope.

Conflict: readme.md says undefined path returns fallback, but index.js dereferences key.split and test.js explicitly asserts undefined path throws. Preserve the tested TypeError as an explicit scoped compatibility choice.
