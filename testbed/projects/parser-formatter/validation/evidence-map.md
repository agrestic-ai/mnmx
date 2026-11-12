# Evidence and adaptation map

Official source: https://raw.githubusercontent.com/squirrelchat/smol-toml/master/README.md
License: BSD-3-Clause; Copyright (c) Squirrel Chat et al., All rights reserved.. License URL is in source/evidence-snapshot.json. Only original paraphrases and independent probes are included; no upstream source is copied.

Pin: source/pin.json hashes the bounded, dated evidence snapshot. Lowdb uses tag v7.0.1. smol-toml master was directly read but no commit could be resolved; this is a content-pinned evidence excerpt, not a frozen upstream checkout. Upstream execution was not performed.

Explicit benchmark intent: the task requests deeper functional adaptations with exact index.mjs APIs. All acceptance entries below are benchmark decisions. They are not assertions of upstream compatibility. Upstream feature observations motivate the domain; endpoint protocol, stricter errors, supported grammar, idempotency and durability policies are benchmark-authored contracts. Confidence: high in stated benchmark intent, bounded in upstream observations. No unresolved contract conflicts.

Baseline status: not comparable. The original does not expose this adapted API; no upstream pass rate or compatibility claim is valid. Missing-candidate and broken-candidate runs are harness checks only, not baseline evidence.

| Acceptance entry | Evidence | Probe coverage |
| --- | --- | --- |
| scalars | Benchmark contract; source snapshot supplies domain inspiration only | visible and heldout `scalars` |
| escape | Benchmark contract; source snapshot supplies domain inspiration only | visible and heldout `escape` |
| paths | Benchmark contract; source snapshot supplies domain inspiration only | visible and heldout `paths` |
| arrays | Benchmark contract; source snapshot supplies domain inspiration only | visible and heldout `arrays` |
| inline | Benchmark contract; source snapshot supplies domain inspiration only | visible and heldout `inline` |
| conflicts | Benchmark contract; source snapshot supplies domain inspiration only | visible and heldout `conflicts` |
| errors | Benchmark contract; source snapshot supplies domain inspiration only | visible and heldout `errors` |
| roundtrip | Benchmark contract; source snapshot supplies domain inspiration only | visible and heldout `roundtrip` |
| format | Benchmark contract; source snapshot supplies domain inspiration only | visible and heldout `format` |
| reject | Benchmark contract; source snapshot supplies domain inspiration only | visible and heldout `reject` |
