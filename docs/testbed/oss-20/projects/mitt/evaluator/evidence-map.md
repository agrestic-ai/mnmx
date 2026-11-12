# Evidence map

Pinned original: 6b41670516ed8e8b738612f60491995470aa63b3; see revision.json and original-snapshot.tar.gz.

| Goal | Explicit intent | Observed evidence | Confidence |
|---|---|---|---|
| mitt-core | readme.md API/Usage and package.json entry conventions | src/index.ts; upstream test/index_test.ts; independent probes.mjs | High for scoped cases after baseline execution |

Source/doc/test inspection establishes API and scope; baseline.json records actual executed observations separately. The original adapter loads the pinned source without its build toolchain; mitt uses Node's stripTypeScriptTypes (type erasure only). No upstream tests or package scripts were executed, no third-party dependencies installed.

Assumptions: modern Node ESM entry conventions intentionally replace historical packaging. Exclusions in feature-inventory.md are deliberate bounded scope.
