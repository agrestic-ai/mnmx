The intended outcome is a reusable standard library of goals and evaluations, plus a harness that turns them into sustained, recoverable development across projects and agent runtimes. The signed, atomic engine supplies trustworthy constraints and history. This interpretation follows the explicit correction that gates are not the main point (U75), reinforced by U126–128 and the standalone-harness request (U80).

1. **Change the project’s top-level outcome to represent the harness and standard library.**  
   **Action: goal edit.** `goals/mnmx.ts` defines the project as `@mnmx/engine` serving external CI phases. That is narrower than the explicit product direction in U75, U80 and U126–128. Add observable project-level outcomes for adopting reusable goals and completing a resumable development cycle in another project; preserve the engine’s contracts.

   **Passing but disappointing:** reconstruction delivers a correct, publishable engine but omits the practical harness and reusable evaluations that the owner identifies as the product.

   **Discriminating observation:** give a separate project the packaged distribution and documented instructions; observe whether it can adopt a library goal, run a cycle, interrupt it and resume with preserved evidence.

   **Contrary evidence:** the README already documents these capabilities extensively; this is a specification-alignment concern, not proof of missing implementation. U1 and `headless` still require separation of engine and harness. The external pilot phases remain valid, separately reported objectives.

2. **Prioritize evidence that operational recovery works across workers over adding more workflow features.**  
   **Action: evidence/priority change.** U171–175 identify duplicate dispatch, repeated unavailable-runner failures and blocked candidates losing useful progress. U183–184 add retained-input replay and verification without another model turn. The harness README now describes claims, shared verifiers, pending candidates, supervised handoffs and `recheck`; the packet does not demonstrate their execution.

   **Passing but disappointing:** isolated command tests pass, yet simultaneous workers repeat the same startup failure, accept stale authority, or require another model session merely to rerun verification.

   **Discriminating observation:** run two workers against one shared queue, make the first verifier unavailable, retain a candidate, then enable a compatible verifier and recheck that exact digest. Observe fencing, retained assertions, queue ownership and zero additional model invocations.

   **Contrary evidence:** `claims#serialized` and the documented workflow already cover important guarantees. Repair implementation only if execution contradicts them. The testbed archive’s passing gates with independent compatibility failures supports stronger observation, not a claim that these particular features are broken.

3. **Keep conversation alignment advisory; strengthen evidence for correction preservation before relying on its recommendations.**  
   **Action: evidence/priority change; no automatic goal edits.** U188 tentatively proposes history analysis; U189 explicitly requests trying it on mnmx. `docs/cli.md` correctly separates review from goal edits. `src/align.ts` limits selection and truncates each message at 3,000 characters; its test establishes scoped extraction, deduplication and citations, not faithful interpretation.

   **Passing but disappointing:** a correctly cited report misses a late correction or treats quoted feedback as an owner decision.

   **Discriminating observation:** test paired histories containing a tentative proposal, quoted assistant advice and a later explicit reversal, including a correction beyond the truncation boundary.

The packet cannot establish current queue order, omitted goal coverage, live pilot completion, implementation correctness or unavailable attachments. U166 explicitly corrects U165; commit/run requests are operational instructions, and unexplained approvals cannot establish the missing proposals’ substance.