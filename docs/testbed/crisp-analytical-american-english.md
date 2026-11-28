# Crisp Analytical American English on the mnmx homepage and README

On November 18, 2026, a blind editor preferred the rubric-guided README introduction and the unguided homepage library descriptions. The headline and the harness explanation tied. The README preference turned on technical precision. Both homepage headlines were identical.

| Passage | First-draft verdict | What mattered |
| --- | --- | --- |
| Homepage headline and introduction | Tie | Both writers kept the same headline and much of the introductory language. |
| Homepage library descriptions | Common brief | Repeating the goal names duplicated the headings. Saying a goal “keeps” a build error-free overstated what a check does. |
| Homepage harness explanation | Tie | Both drafts named the actors and retained the example, repair order, and timing of held-out checks. |
| README introduction | With the standard | The governing hold passes on attested evidence. The other draft made the evidence the thing that passes the hold. |

## Method

Two fresh read-only Codex sessions using `gpt-6.1-sol` each edited the same four passages once. Both received the original copy, audience, technical-preservation instructions, surrounding-page notes, length limits, and output format. One also received the goal statement and [editorial rubric](../../goals/judges/crisp-analytical-american-english.md). The examples in the rubric concern a bridge and a public agency.

A third fresh session of the same model saw the source passages and anonymized drafts. It assessed fidelity, technical detail, usefulness, and readability for each audience. The order was randomized, with each arm displayed first twice. The reviewer could choose either draft or call a tie.

The first review missed that the three identifiers in the library descriptions were already visible as headings. A fourth fresh session reviewed that pair blind with the existing headings supplied. It also chose the common brief, citing repetition and the distinction between checking evidence and keeping a build error-free. This was a follow-up on the same pair. The trial covered four passages from one project and measured editorial preference. Reader comprehension was unmeasured.

## Applied edits

The checked-in copy incorporates editorial changes after the blind review. The homepage now puts the implementation check before the subscription choices and describes what the evals observe. The README opens with the decision the engine makes, then explains its relationship with the harness. These changes were outside the first-draft scoring.

## Passage evidence

Each disclosure contains the source, the exact first drafts, the original blind rationale, and the final copy. The library entries appear in their on-page order under `build.typecheck`, `build.tests`, and `tests.faithful`.

### Homepage headline and introduction
**Tie.** Blind order was A = with the standard, B = common brief.
<details>
<summary>Read the passages and review</summary>

**Original**

> Reusable goals and evals. A harness to run them.

> Connect short-term work to long-term goals with the mnmx standard library. Bring your own Codex or Claude subscription, or use Pi with a provider like OpenRouter. The harness checks each implementation against your goals.

**Draft A**

> Reusable goals and evals, with a harness to run them.

> Use the mnmx standard library to connect short-term work to long-term goals. Bring your own Codex or Claude subscription, or use Pi with a provider like OpenRouter. The harness checks each implementation against your goals.

**Draft B**

> Reusable goals and evals, with a harness to run them.

> Connect short-term work to long-term goals with the mnmx standard library. Use your own Codex or Claude subscription, or run Pi with a provider like OpenRouter. The harness checks each implementation against your goals.

**Blind reviewer**

> Both preserve the standard library, subscription and provider options, and goal-based implementation checks. A's “Use the mnmx standard library to connect” and B's “Connect short-term work ... with the mnmx standard library” differ cosmetically. “Bring your own” versus “Use your own” is likewise immaterial. Neither omits a source claim or introduces meaningful semantic drift.

**Applied copy**

> Reusable goals and evals, with a harness to run them.

> Use the mnmx standard library to connect short-term work to long-term goals. The harness checks each implementation against those goals. Use your own Codex or Claude subscription, or run Pi with a provider such as OpenRouter.

</details>

### Homepage library descriptions
**Common brief.** Blind order was A = common brief, B = with the standard.
<details>
<summary>Read the passages and review</summary>

**Original**

> Import a goal from `@mnmx/engine/stdlib`, give it an owner, and supply the evidence from your project. The same definition can serve many projects.

> Keep strict TypeScript builds error-free. The eval reads the compiler report and checks for zero errors.

> Keep the test suite passing. The eval checks the run succeeded with zero failures.

> Check whether the tests cover the behavior users rely on. Your reviewer uses the shared rubric to score the evidence and identify gaps.

**Draft A**

> Import a goal from `@mnmx/engine/stdlib`, assign an owner, and supply evidence from your project. Reuse the same goal definition across projects.

> Keep strict TypeScript builds error-free. The eval reads the compiler report and checks for zero errors.

> Keep the test suite passing. The eval checks that the run succeeded with zero failures.

> Assess whether tests cover the behavior users rely on. Your reviewer scores the evidence against the shared rubric and identifies gaps.

**Draft B**

> Import a goal from `@mnmx/engine/stdlib`, assign an owner, and supply evidence from your project. You can reuse the same goal definition across projects.

> `build.typecheck` keeps strict TypeScript builds error-free. Its eval reads the compiler report and checks for zero errors.

> `build.tests` keeps the test suite passing. Its eval checks that the test run succeeded with zero failures.

> `tests.faithful` checks whether tests cover the behavior users rely on. Your reviewer scores the evidence against the shared rubric and identifies gaps.

**Blind reviewer**

> A preserves all source details in accessible homepage language: “Reuse the same goal definition across projects” and “scores the evidence against the shared rubric” are faithful and clear. B adds the identifiers “build.typecheck,” “build.tests,” and “tests.faithful,” which the source does not establish and first-time visitors do not need. B also says these goals “keep” builds error-free and tests passing, potentially implying enforcement beyond evaluation. A has no material omission or semantic drift.

**Applied copy**

> Import a goal from `@mnmx/engine/stdlib`, assign an owner, and supply evidence from your project. You can reuse the same definition across projects.

> The eval passes when the compiler reports zero errors for a strict TypeScript build.

> The eval checks that the test run succeeded with zero failures.

> Your reviewer uses a shared rubric to assess whether the tests cover the behavior users rely on and to identify gaps.

**Follow-up with visible headings.** A = with the standard, B = common brief.

> B reads naturally beneath the existing headings without repeating identifiers. A’s “`build.typecheck` keeps” and “`build.tests` keeps” also imply that goals maintain passing builds and tests, whereas the evals check evidence. B’s “The eval reads the compiler report and checks for zero errors” accurately explains that role. “Reuse the same goal definition across projects” is concise and clear for first-time visitors, and “Assess whether tests cover the behavior users rely on” introduces the rubric-based review naturally.

</details>

### Homepage harness explanation
**Tie.** Blind order was A = common brief, B = with the standard.
<details>
<summary>Read the passages and review</summary>

**Original**

> Choose an agent for each role. Codex can plan, Claude Code can build, and Pi can run the review through OpenRouter. The harness calls your authenticated CLIs and checks the build against the same fixed goals. In the `regexparam` example, a check catches an extra trailing slash when an optional parameter is missing.

> The builder gets the failure as feedback for a repair. After the repair rounds, the harness runs held-out cases and saves the results alongside each attempt.

**Draft A**

> Choose an agent for each role: Codex can plan, Claude Code can build, and Pi can run the review through OpenRouter. The harness calls your authenticated CLIs and checks each build against the same fixed goals. In the `regexparam` example, a check catches an extra trailing slash when an optional parameter is missing.

> The harness sends failures back to the builder as feedback for repairs. After the repair rounds, it runs held-out cases and saves the results alongside each attempt.

**Draft B**

> Choose an agent for each role: Codex can plan, Claude Code can build, and Pi can review through OpenRouter. The harness calls your authenticated CLIs and checks the build against the same fixed goals. In the `regexparam` example, a check catches an extra trailing slash when an optional parameter is missing.

> The harness sends the failure to the builder as feedback for a repair. After the repair rounds, it runs held-out cases and saves the results alongside each attempt.

**Blind reviewer**

> Both retain role selection, authenticated CLIs, fixed goals, the precise regexparam failure, repair feedback, held-out cases, and saved results. A's “run the review” versus B's “review” is cosmetic. A slightly generalizes “the build” and “the failure” to “each build” and “failures ... repairs”; B tracks the source's singular example more closely, but this does not materially change the workflow or usefulness. Neither omits a source claim.

**Applied copy**

> Choose an agent for each role. Codex can plan, Claude Code can build, and Pi can review through OpenRouter. The harness calls your authenticated CLIs and checks each build against the same goals. In the `regexparam` example, a check caught an extra trailing slash when an optional parameter was missing.

> The harness sends the failure to the builder for repair. After the repair rounds, it runs held-out cases and saves the results alongside each attempt.

</details>

### README introduction
**With the standard.** Blind order was A = with the standard, B = common brief.
<details>
<summary>Read the passages and review</summary>

**Original**

> `@mnmx/engine` is a goal and compliance engine for work done by people and agents together. It keeps goals, evidence and history in git, and decides what may land: a change needs finished prerequisites and every governing hold to pass on attested evidence, and every land, rejection, claim and judgment is a signed record on the goal's own chain. It is headless. A harness, whether a CI job, an agent loop or a bot, owns attention and execution and makes three calls: `read`, `check` and `submit`.

> mnmx is a library with an optional `mnmx` command wrapper. It is not an autonomous agent. A harness owns scheduling, building, testing, signing and key management. The engine checks goals and evidence, then records the decision and lands eligible work atomically. It requires Node.js 22.18 or later, has no runtime package dependencies, and requires `git` for its production `GitStore`.

**Draft A**

> `@mnmx/engine` is a goal and compliance engine for work done jointly by people and agents. It keeps goals, evidence, and history in git and decides which changes may land. A change needs completed prerequisites, and every governing hold must pass on attested evidence. Each land, rejection, claim, and judgment becomes a signed record on the goal's own chain.

> The engine is headless: a harness—such as a CI job, an agent loop, or a bot—owns attention and execution and makes three calls: `read`, `check`, and `submit`. mnmx is a library with an optional `mnmx` command wrapper, not an autonomous agent. The harness handles scheduling, building, testing, signing, and key management. The engine checks goals and evidence, records the decision, and lands eligible work atomically.

> The package requires Node.js 22.18 or later and has no runtime package dependencies. Its production `GitStore` requires `git`.

**Draft B**

> `@mnmx/engine` is a goal and compliance engine for work shared by people and agents. It stores goals, evidence and history in git and decides which changes may land. A change requires finished prerequisites and attested evidence that passes every governing hold. Every land, rejection, claim and judgment is a signed record on the goal's own chain.

> The engine is a headless library with an optional `mnmx` command wrapper. A harness—such as a CI job, an agent loop or a bot—owns attention and execution through three calls: `read`, `check` and `submit`. mnmx is not an autonomous agent: the harness handles scheduling, building, testing, signing and key management. The engine checks goals and evidence, records the decision, and lands eligible work atomically.

> The package requires Node.js 22.18 or later and has no runtime package dependencies. Its production `GitStore` requires `git`.

**Blind reviewer**

> A improves readability while preserving the precise condition that “every governing hold must pass on attested evidence.” B's “attested evidence that passes every governing hold” shifts the grammatical subject of passing from holds to evidence, blurring the engine's decision semantics. A also clearly separates the headless engine, harness responsibilities, and runtime requirements. It retains the three calls, signed records on the goal's own chain, atomic landing, optional wrapper, Node.js minimum, dependency claim, and GitStore requirement, with no material omission or semantic drift.

**Applied copy**

> `@mnmx/engine` decides which changes people and agents can land. A change needs completed prerequisites, and every governing hold must pass on attested evidence. The engine lands eligible work atomically. It keeps goals, evidence, and history in Git. Each goal has its own chain of signed records for changes that land, rejections, claims, and judgments.

> A harness runs the work. A CI job, agent loop, or bot schedules work, runs builds and tests, handles signing, and manages keys. It calls the engine through `read`, `check`, and `submit`.

> The engine is a headless library with an optional `mnmx` command wrapper. It requires Node.js 22.18 or later and has no runtime package dependencies. Its production `GitStore` requires `git`.

</details>
