# Primary live cohort audit

pass-with-limitations; 868 checks, 0 failed.

All 20 original project manifests and copied fixed goals/suites match cohort.json. The preserved 22 attempts have matching candidate and extracted archive manifests, archive hashes, probe clones, complete registered result IDs, and measurement bindings to artifacts, results, configurations and pinned inputs. Measurement subjects recompute and runner attestation content hashes and Ed25519 signatures verify. All request hashes recompute; declared models and distinct per-project agent IDs match responses and driver records. There are 20 initial build handoffs and 44 total handoffs.

All 20 initial candidates pass every registered mechanical case. All 20 finish accepted after 22 total attempts. qss and regexparam have byte-identical artifact file manifests across their two attempts; these are reviewer false positives corrected through no-op handoff and fresh review, with zero code repair successes. Current summary.json separates these counts.

Independent final reruns on temporary candidate clones passed the full stable and extra suites for clsx (A), mri (B), p-retry (C, including registered null regression), qss, and regexparam. Archived runs were not modified. JSON includes individual rerun rows and temporary clone paths.

Limitations and report caveat:

- Model names and agent IDs are declarations in response JSON; actual dispatch requires the coordinator tool journal.
- Shared filesystem isolation is instructional; the harness does not claim adversarial sandboxing.
- Registered case success demonstrates the scoped acceptance samples, not full upstream compatibility.
- live-loop driver.json repairSuccess includes review-only acceptance recovery; current live-suite summary.json/results.md distinguish reviewCorrections from code repairSuccesses.

No candidate, provenance-binding, manifest, or registered-suite failure reproduced.
