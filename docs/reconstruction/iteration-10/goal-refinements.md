# Goal refinement decision

Frozen inputs and the live repository goals remain unchanged. `goal-refinements.diff` and `next-series.ts` contain a proposed next-cycle clarification, not an input retroactively supplied to the builder.

| Finding | Goal | Classification | Decision |
| --- | --- | --- | --- |
| X01: judgment-selected series proposes a mechanical ratchet | judges, series | Historical requirement absent from current bundle; ambiguous | Current text says judgments never gate, but a proposal does not gate. Preserve observation without treating it as a demonstrated current-goal violation. Proposed series.ratchet clarification explicitly confines proposals to the mechanical measure defining the hold, restoring the historical intent. |
| X18: public forecast has identical date endpoints | series.trends | Clear goal ignored | Keep the explicit date-range-or-nothing requirement. |
| X19: statement-only direct serving goal suppresses drift | signals.drift | Clear goal ignored | Keep the requirement over serving holds, not every serving goal. |
| Original X10/X11: target-only values absent from records and stalled rollup | goal.unit, records, series, signals | Original defect | Preserve intended behavior; reconstruction passes the bounded cases. Do not alter original implementation in a replay task. |
| History-scanning projections and approximate statistical intervals | code.cost, series | Disclosed/inspection limitations | Retain requirements and separate rubric/coverage qualifications from executed failures. |
| Multi-week external pilot objectives | phase.* | Untested operational objectives | Do not claim deployment evidence from local reconstruction. |

## Proposed clarification rationale

Iteration 7–9 evidence and the retained evaluator-only X01 case explicitly prohibit judgment-driven mechanical ratchets. That prohibition disappeared from the current builder bundle. The current phrases “guide and never gate” and “a proposal changes nothing until a person lands it” do not decide whether advisory proposals are allowed. The initial evaluation mistakenly treated the historical test as a current explicit requirement; coordinator review corrected the classification. The proposed wording restores that historical intent for a future cycle, rather than weakening acceptance or blaming the builder for unseen text. It is staged here for review, not applied to the live goals or lockfile.

No evaluator findings were sent back to the builder. The two demonstrated current-goal failures do not need more specification. This completes one independent cycle and does not establish full convergence.
