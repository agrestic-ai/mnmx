# p-timeout independent review plan

Prepared from the frozen requirement bundle and registered coverage map before candidate inspection.

Use manual custom timers for timeout, clearing, and Infinity; verify timer handles, input identity and cancel invocation. Check abort precedence with Infinity, and cross timeout cancel with fallback and silent message. Resolve overlap semantics against the scoped requirements before assigning a gate.

Run the registered and new cases against the frozen candidate and a fresh extraction of the pinned original. Use strict identity assertions where the goal promises identity. Reproduce failures independently before assigning them to a clear requirement, a scope ambiguity, a probe error, or a reference defect. Retain portable checks grounded in the bundle. Record ambiguous diagnostics in the review.
