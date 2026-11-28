# mnmx's goals

A reconstruction succeeds by satisfying the observable contracts in these goals.
The existing engine is evidence and a useful baseline, not a reference implementation
that a rebuild must copy. An alternative may improve on defects in the baseline.

Earlier signed decisions for this repository’s former root goal are available at
`refs/records/agrestic`. New decisions for the `mnmx` goal use `refs/records/mnmx`.

## Clarity by default

Programming here means making clear, maintainable behavior. A reader should be
able to explain the problem and what users can rely on before decoding the
implementation. State assumptions and unresolved requirements explicitly; the
current code is not a substitute for understanding a user's need.

For consequential operations, make the relevant preconditions, valid states,
successful outcomes and failure guarantees discoverable. A maintainer should be
able to trace these contracts to their enforcement and evidence, then explain how
a plausible behavior change affects them and how to verify it. Automated feedback
supports that reasoning; passing checks alone do not establish clear requirements.

Prefer straightforward, readable solutions. Complexity earns its place through a
concrete requirement or evidenced benefit, not fewer lines, more reuse or apparent
sophistication. Design for known responsibilities and plausible changes rather
than speculative future features. No mandatory architecture, documentation
template or new testing ritual follows from this preference.

The existing quality goals divide this review: `code.narrative` explains intent
and behavior; `code.fidelity` traces contracts and state transitions; `code.focus`
assesses change impact and verification; `code.essential` justifies complexity;
`code.cost` assesses scaling without obscuring correctness. `tests.faithful`
assesses understandable evidence for the promised behavior.

## Binding behavior

Preserve the explicit package and public API requirements, goal semantics,
identity and evidence rules, signed history, atomic writes, claims, certification,
series and signals. Failure behavior matters: refusal, unknown results, retries,
and unchanged authoritative state where promised are part of the contract.
Required exports and explicitly specified data or type contracts remain binding.

Internal algorithms, module boundaries, filenames, helper names, caches, indexes,
and test organization are implementation choices. Review maintainability by how
well a reader can understand responsibilities and safely change the system, not
by resemblance to the current repository or a prescribed file list.

## Evidence and quality

The test suite collectively demonstrates the acceptance entries. Several tests
may cover different aspects of one entry; one test may support several entries.
Tags provide traceability for the local runner, not proof of coverage or a demand
that each test cover every clause. Unit, integration, property, regression and
other suitable tests may be combined. Important success paths, refusals, integrity
boundaries and recovery behavior need credible evidence.

Mutation testing, instrumentation and independent probes are useful techniques,
not mandatory rituals or universal per-test gates. Select evidence proportionate
to the risk and claim. Distinguish observed defects, weak or missing evidence,
accepted design differences, and optional improvements. Disclose material gaps;
neither a passing test count nor a perfect rubric score proves all bugs absent.
Quality rubrics guide review; a less-than-perfect score is not by itself a failed
behavioral contract. Explain the concrete user or maintenance impact of findings.

Routine current-state operations should not repeatedly process the entire retained
history. Assess total operation cost, with cold reconstruction, requested history
output and historical analytics accounted for according to their relevant inputs
and outputs. Caches and indexes are valid when correctness, invalidation and
rebuilding from signed Git truth remain understandable and reliable.

## Scope

Package reconstruction and validation are separate from the phase goals for a live
external CI pilot. Report pilot milestones separately; local package tests cannot
establish weeks of production operation. Historical replay reports retain the
criteria used at the time and are not retroactively regraded by these clarifications.
