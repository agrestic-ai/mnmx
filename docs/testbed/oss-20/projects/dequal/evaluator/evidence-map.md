# Evidence map

Pinned original: 37c21f675c1f538f2d4b63ebf19a161411e7a5fd; see revision.json and original-snapshot.tar.gz.

| Goal | Explicit intent | Observed evidence | Confidence |
|---|---|---|---|
| dequal-core | readme.md API/Usage and package.json entry conventions | src/index.js; upstream test/index.js; independent probes.mjs | High for scoped cases after baseline execution |

Source/doc/test inspection establishes API and scope; baseline.json records actual executed observations separately. The original adapter loads the pinned source without its build toolchain; mitt uses Node's stripTypeScriptTypes (type erasure only). No upstream tests or package scripts were executed, no third-party dependencies installed.

Assumptions: modern Node ESM entry conventions intentionally replace historical packaging. Exclusions in feature-inventory.md are deliberate bounded scope.
