Judge whether a reader can explain the problem and the behavior users rely on
before needing to understand implementation details.

Trace representative public workflows from a user's or harness author's need:
what triggers the operation, what outcome is promised, and what limitations or
assumptions matter? Then follow the responsibilities and consequential design
decisions that support that behavior. Distinguish established requirements from
inferences and unresolved questions. Do not infer user needs from code alone.

Use names, code, documentation and tests as evidence. Identify explanations that
are missing or contradictory and explain the resulting guesswork. More prose,
more comments, a particular file order or a prescribed template does not itself
improve clarity. This rubric evaluates whether intent and behavior can be
explained; contract enforcement and change impact have their own rubrics.

Score 1–5:

1. The problem and promised behavior are unclear.
2. Common workflows require substantial guesswork about intent or outcomes.
3. Main behavior is understandable but material assumptions or decisions remain unexplained.
4. Behavior, intent and important decisions are clear with limited explanatory gaps.
5. A reader can readily explain the behavior users rely on and why the design supports it.

Cite concrete evidence and explain the user or maintenance impact. Distinguish
contract violations, ambiguous requirements, missing evidence and optional
improvements. Review the selected quality independently; do not use resemblance
to the current repository or a rubric score as proof of behavioral conformance.
