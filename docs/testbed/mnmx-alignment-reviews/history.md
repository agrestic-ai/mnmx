The intended outcome is a reusable standard library of hierarchical goals and evaluations, plus a portable harness that turns those goals into sustained development across agent sessions and model providers (U75, U80, U126–128). Success means preserving purpose, evidence and work history while improving actual functionality, rather than merely passing gates or reproducing source code (U34, U169).

These are ranked decisions about priorities and acceptance, not findings that the current implementation lacks particular features.

1. **Prioritize reusable verification evidence and recovery over additional model-driven retries.**  
   **Action: evidence/priority change.** Make the acceptance unit a specific claim, its candidate revision and the evidence that supports it. Preserve partial findings and rerun verification on an unchanged candidate without another implementation turn.

   **Evidence:** U169 distinguishes induced pecking behavior from naturally occurring play. U175 distinguishes assertion failures, unavailable runners and hardware requirements. U183 requests replayable retained failures; U184 requests exact-candidate rechecks and harness-generated receipts.

   **Passing but disappointing:** A loop reports success because focused tests pass, while ordinary play remains unverified; alternatively, a correct candidate stays “blocked” after an environment failure.

   **Discriminating observation:** Change only the verifier environment. Can the same candidate receive a new verdict while retaining its previous failure, partial coverage and unresolved claim?

   **Contrary evidence:** U175 says repair attempts and retained claim checkpoints already exist. The priority is making that knowledge reusable across workers, not assuming recovery is absent.

2. **Keep goals stable during execution; use versioned feedback and history to decide when their meaning should change.**  
   **Action: goal edit, if current goals fail to express this boundary.** Treat conversation analysis as evidence for alignment, with explicit corrections carrying more authority than exploratory ideas.

   **Evidence:** U166 explicitly corrects U165: the critique loop may propose and accept goal changes, but goals otherwise remain stable. U185–186 distinguish changing goals from adding queue work. U188 tentatively suggests periodic history analysis; U189 explicitly requests a self-test, with changes separated by a prior commit.

   **Passing but disappointing:** History analysis converts every suggestion into a requirement, or goal maintenance rewrites acceptance until an existing candidate passes.

   **Discriminating observation:** Given U165 and U166 together, does analysis retain the correction and distinguish it from tentative suggestions such as TOML in U55?

   **Contrary evidence:** Fixed-goal experiments were repeatedly required (U36–41, U92), but deliberate revisions were also authorized (U54, U87). Stability is contextual, not permanent immutability.

3. **Keep simultaneous loops as a product requirement, with item-scoped coordination and durable blocked work.**  
   **Action: evidence/priority change; implementation repair only where demonstrated.**

   **Evidence:** U171 reports duplicate queue selection; U173 explicitly requests `claim-next`; U174 defines the desired initialize-and-run-parallel-loops workflow. U175 asks for shared recovery decisions and completion validation against the claimed item.

   **Passing but disappointing:** Workers acquire different claims but repeatedly investigate the same unavailable runner, or unrelated queue edits invalidate completed work.

   **Discriminating observation:** Two workers claim concurrently while a dispatcher changes an unrelated item. Does each retain valid ownership and usable verification progress?

   **Contrary evidence:** Claims and checkpoints already existed (U175); adding another lock alone would not establish this workflow.

The packet establishes requested direction, not present implementation quality. It cannot establish current goal contents, shipped behavior, experiment outcomes, or completion of requested fixes. Commit, merge and deployment instructions are operational evidence, not proof of success.