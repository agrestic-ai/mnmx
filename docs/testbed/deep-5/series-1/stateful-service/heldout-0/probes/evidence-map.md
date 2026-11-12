# Evidence and adaptation map

Official source: https://raw.githubusercontent.com/typicode/lowdb/v7.0.1/src/core/Low.ts
License: MIT; Copyright (c) 2021 typicode. License URL is in source/evidence-snapshot.json. Only original paraphrases and independent probes are included; no upstream source is copied.

Pin: source/pin.json hashes the bounded, dated evidence snapshot. Lowdb uses tag v7.0.1. smol-toml master was directly read but no commit could be resolved; this is a content-pinned evidence excerpt, not a frozen upstream checkout. Upstream execution was not performed.

Explicit benchmark intent: the task requests deeper functional adaptations with exact index.mjs APIs. All acceptance entries below are benchmark decisions. They are not assertions of upstream compatibility. Upstream feature observations motivate the domain; endpoint protocol, stricter errors, supported grammar, idempotency and durability policies are benchmark-authored contracts. Confidence: high in stated benchmark intent, bounded in upstream observations. No unresolved contract conflicts.

Baseline status: not comparable. The original does not expose this adapted API; no upstream pass rate or compatibility claim is valid. Missing-candidate and broken-candidate runs are harness checks only, not baseline evidence.

| Acceptance entry | Evidence | Probe coverage |
| --- | --- | --- |
| empty | Benchmark contract; source snapshot supplies domain inspiration only | visible and heldout `empty` |
| create | Benchmark contract; source snapshot supplies domain inspiration only | visible and heldout `create` |
| list | Benchmark contract; source snapshot supplies domain inspiration only | visible and heldout `list` |
| update | Benchmark contract; source snapshot supplies domain inspiration only | visible and heldout `update` |
| delete | Benchmark contract; source snapshot supplies domain inspiration only | visible and heldout `delete` |
| idempotency | Benchmark contract; source snapshot supplies domain inspiration only | visible and heldout `idempotency` |
| conflict | Benchmark contract; source snapshot supplies domain inspiration only | visible and heldout `conflict` |
| durable | Benchmark contract; source snapshot supplies domain inspiration only | visible and heldout `durable` |
| concurrent | Benchmark contract; source snapshot supplies domain inspiration only | visible and heldout `concurrent` |
| failure | Benchmark contract; source snapshot supplies domain inspiration only | visible and heldout `failure` |
