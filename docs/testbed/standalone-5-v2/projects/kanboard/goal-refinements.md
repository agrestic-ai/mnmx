# Goal refinements, v2

Goal ID and acceptance-entry IDs remain unchanged.

- **projects-columns — silent semantics clarified:** `updateColumn` uses its explicit parameter defaults when omitted, unlike partial `updateTask`. V1 paired original probes established this distinction.
- **movement/status — ambiguity resolved:** one contiguous stored order per column includes active and closed tasks. Status changes preserve position and location; moves shift every stored destination task. This chooses the literal consistency invariant already intended by v1 rather than alternating between upstream's inconsistent active/closed behaviors. It is not a requirement to reproduce those bugs. Some new original baseline cases are therefore expected to fail and are labeled baseline defects.
- **browser — existing security requirement made explicit:** failed and absent login cannot expose board contents through direct navigation.

V1 checks 01–16 retain their IDs and assertions. New cases 17–22 add independent invalid-login/direct-navigation, omitted-column-defaults, mixed-status ordering, closed-task move/reopen, restart-state, and fresh-database workflows. Held-out variants change operation order and state composition. No old artifacts were changed.
