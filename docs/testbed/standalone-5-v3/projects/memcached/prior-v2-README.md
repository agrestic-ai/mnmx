# memcached corrected-goal cohort, version 2

See goals/README.md and goals/goals.json for the source-free builder contract. See goal-refinements.md and goal-refinements.diff for corrections. The original pin, source archive, license and build evidence remain under `../../../standalone-5/projects/memcached`; evidence/original-reference.json gives its absolute path. This version uses the same original binary; original/index.mjs is a public launcher, not a reimplementation.

Run original baselines from this directory: `node checks/visible.mjs original` and `node checks/heldout.mjs original`. Node 22.18+ is required; Memcached requires loopback TCP permission. Original binaries are under /tmp as recorded by the adapter. The root cohort supplies the persistent-probe reviewer adapter before freezing run inputs. Two repairs are allowed; historical runs remain immutable.
