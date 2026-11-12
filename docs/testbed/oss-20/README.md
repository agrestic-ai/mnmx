# Twenty-project Agrestic reconstruction test bed

This series tests functional reconstruction, not source similarity. It uses small
JavaScript libraries so that each scoped project can be built and independently
exercised. It does not establish performance on full applications, other runtimes,
or the whole open-source ecosystem.

The selected projects are mitt, clsx, dlv, dset, klona, dequal, flattie, mri, qss,
regexparam, tinydate, rosetta, templite, obj-str, p-limit, p-map, p-retry, p-timeout,
quick-lru, and yocto-queue. Each project records its upstream URL, pinned revision,
license, included functionality, exclusions and evidence in its evaluator area.

## Protocol

1. Sol inspects a pinned original, creates observable Agrestic goals and an
   evaluator-only stable suite, and executes the original baseline.
2. A fresh `gpt-6.1-terra` agent receives only copied requirements bundles and empty
   output paths. Multiple independent libraries may be assigned to one agent;
   this is batch isolation, not a separate model context per library. No original,
   prior build, baseline or evaluation is disclosed to builders.
3. The coordinator verifies bundle hashes and freezes the reconstruction before
   evaluation. Archives, reports and SHA-256 identities are retained.
4. A separate fresh `gpt-6.1-sol` evaluator writes its plan before opening the
   reconstruction, executes the stable cases, checks the original, records
   additional probes separately and classifies every non-pass.
5. The coordinator feeds independently executed case results through Agrestic's
   actual goal validation, attestation and `Engine.check` machinery. An acceptance
   entry is demonstrated only if every mapped case passed; missing, ambiguous,
   unsupported and untested cases never count as demonstrated.
6. Sol may refine ambiguous or silent goals without weakening acceptance. Clear
   ignored requirements remain implementation failures. Engine changes require a
   reproduced engine defect, otherwise improve the test-bed harness or goals.
7. Up to three cycles per project, with fresh Terra and Sol agents per cycle.
   Do not claim convergence without a fresh unchanged-goal confirmation run and
   no remaining material contract gap. Preserve failures and prior goals.

Isolation is instruction-only on a shared filesystem, not a security boundary.
All sources stay local; this workflow does not publish or replace upstream code.
Existing local Agrestic changes are preserved. The user request on 2026-11-10
explicitly authorizes this new series, superseding the earlier pause for self-replay.

## Layout

`projects/<name>/bundle` is the latest requirements only. `evaluator` holds the
original snapshot, source provenance, acceptance cases, probes and baseline.
`iteration-N` holds the exact input bundle, manifest, frozen reconstruction,
independent evaluation, measurements, refinement rationale and model identities.
Source archives are local artifacts; source licenses are retained with originals.

Use `node scripts/testbed/replay.mjs` for prepare, freeze and gate operations;
run without arguments for usage. Project reports contain evaluation reproduction
commands. The final aggregate report records actual results and limitations.

## Navigation

- [Selected projects and revisions](selection.md)
- [Results by project and cycle](results.md)
- [Experiment findings and decisions](findings.md)
- [Sol harness audit](harness-audit.md)
- [Model and agent provenance](agents.json)

The engine uses a local ephemeral trust ring to check imported, independently executed evaluator results. This is an experiment harness, not production CI attestation or a durable engine submission history. Models and isolation are recorded separately from cryptographic evidence integrity.
