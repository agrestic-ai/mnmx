The intended outcome is trustworthy, recoverable goal-driven development: a headless engine admits changes only when prerequisites and governing holds pass on candidate-bound, attested evidence, then atomically preserves signed history. Harnesses perform the work. Goals should also support satisfactory reconstruction without copying the existing implementation (`README.md`; `goals/README.md`; `goals/principles.ts`).

Ranked by consequence:

1. **Prioritize demonstrated behavioral gaps over additional gate machinery.**  
   **Action: evidence/priority change; implementation repair where an explicit requirement is already clear.**  
   The archive reports passing round-two ledger gates alongside three Kanboard and two Mermaid diagnostic failures; migration classified three observations as required and two as ambiguous (`docs/testbed/README.md`). The replay classification rules explicitly distinguish ignored requirements from missing specifications (`skills/goal-replay/SKILL.md`).  
   **Passing but disappointing:** another accepted candidate retains known required failures while its gate and traceability reports look complete.  
   **Discriminating observation:** on the exact successor candidate, rerun a previously required diagnostic against its cited acceptance entry and compare the recorded result with the acceptance report. A remaining failure calls for repair; unclear scope calls for a separate decision.  
   **Contrary evidence:** repaired successor candidates are referenced, and supplemental diagnostics already expose failures without rewriting historical verdicts (`packages/harness/README.md`). Their current results are unavailable, so this is a priority recommendation, not a claim that those defects remain.

2. **Resolve the engine/worker boundary explicitly.**  
   **Action: tentative goal edit, conditional on confirming package responsibility.**  
   `goals/headless.ts` says nothing in the package schedules work. Yet `README.md` and `docs/cli.md` describe the engine-shipped `mnmx` executable dispatching parallel loop workers. Its mechanical surface check examines executable names and network imports; it cannot establish the scheduling prohibition.  
   **Passing but disappointing:** the package passes `headless` while embedding work scheduling, making the promised division of responsibility misleading.  
   **Discriminating observation:** trace `mnmx loop --workers 2` through the package boundary: does the engine wrapper merely delegate to the separately installed harness, or own worker scheduling?  
   **Contrary evidence:** separate engine/harness packaging is documented throughout. If delegation is the intended contract, narrowly permit that in the goal; otherwise repair implementation. The packet does not establish which behavior exists.

3. **Keep external pilot milestones separate and sequence attention through observation first.**  
   **Action: no goal change; evidence/priority change if development claims outrun pilot evidence.**  
   `goals/phases.ts` explicitly requires external CI observation before gating, then four-week operational demonstrations before later phases. `goals/README.md` explicitly separates these from package reconstruction.  
   **Passing but disappointing:** excellent local checks and resumable harness demonstrations coexist with unrecorded real merges or unreplayable pilot verdicts.  
   **Discriminating observation:** reconcile every merge in a defined external-pilot interval with signed records, including missing-evidence cases, then independently replay sampled verdicts from repository data.  
   **Contrary evidence:** local pilot and replay workflows already exist; they enable this observation but do not establish sustained operation.

These are documented contracts and analytical recommendations, not recovered owner corrections. No historical owner-message evidence establishes explicit corrections or preference changes. Packet commands and skill procedures are operational instructions, not observations. Current queue order, pilot status, successor validation, omitted goals, and actual scheduling behavior cannot be established.