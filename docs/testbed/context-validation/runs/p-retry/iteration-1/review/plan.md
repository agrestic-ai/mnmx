# p-retry independent review plan

Prepared from the frozen requirement bundle and registered coverage map before candidate inspection.

Use deferred hooks and zero delays to observe async policy sequencing and exact error/return identities. Compare hook and policy behavior on exhaustion and explicit AbortError. Check Infinity retry accounting and midflight abort during the retry delay separately from already-aborted scope.

Run the registered and new cases against the frozen candidate and a fresh extraction of the pinned original. Use strict identity assertions where the goal promises identity. Reproduce failures independently before assigning them to a clear requirement, a scope ambiguity, a probe error, or a reference defect. Retain portable checks grounded in the bundle. Record ambiguous diagnostics in the review.
