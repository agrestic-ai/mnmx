# Repair report

Preserved undefined rejection reasons in the ordered AggregateError by distinguishing sparse slots from populated error entries. Added a regression covering an undefined reason, a later error, out-of-order completion, and visiting every item.

Validation: Node v26.13.0 `node --test` passed; the unchanged stable and extra probe suites all passed. `npm test` could not run because npm was not on PATH; the equivalent node test runner was invoked directly.
