# Matched build–test–repair comparison

The control is a short build–test–review–repair loop. The treatment runs the standalone Agrestic harness with its usual frozen artifacts, engine-backed acceptance checks, and retained stage evidence. Both call the same builder and independent reviewer adapter. This experiment isolates those orchestration differences under matched feedback.

## Run a pair

Use Node.js 22.18 or later, build the engine with `npm run build`, and install the standalone harness's dependencies if needed. Authenticate the Codex CLI for the configured models. Run from the repo with a new output directory whose parent already exists.

```sh
node scripts/testbed/matched-comparison/run.mjs \
  docs/testbed/matched-comparison/regexparam.json /tmp/agrestic-matched-pair
```

The spec selects a source-free requirements bundle and the visible checks from a standalone harness config. List only visible assets under `visibleFiles`. Supply a separate evaluator directory with a suite command, disjoint case IDs, a requirement mapping and user-facing defect ID for each case, and an independent pinned reference. Freeze the evaluator before launching either arm. An evaluator author should work from the contract and the reference's public behavior before seeing either arm's output.

The runner validates the visible and fresh probes against the reference. It gives both arms the same prompts, separately launched provider sessions, model and reasoning effort per role, visible test commands and case payloads, reviewer output contract, repair diagnostics, repair count, per-call timeout, and check timeout. Repair diagnostics contain only the prior visible failures and the prior review for that arm. Identical feedback rules can yield different findings from different candidates and reviewers.

The control stops when all visible tests and its review pass, or when it uses up its repair budget. The treatment uses the same inputs and stops according to the harness's engine-backed acceptance and review. Both can run at most one build and review plus the configured number of repair and review rounds. For the pilot this means six provider calls per arm, each with a 180-second timeout. The runner measures actual token usage from provider events.

## Outcome and evidence

The runner only scores the frozen candidate artifacts after both live arms finish. The evaluator has no role in builds, reviews or repairs. The subprocesses are trusted local code and the agents' separation from the evaluator relies on their workspace and prompt instructions. Use read-isolated workers for an experiment that requires enforced secrecy.

- **First-pass success** requires live acceptance at attempt zero and all fresh cases passing.
- **Final success** requires live acceptance and all fresh cases passing on the last attempt. **Repaired success** is a final success after a failed first pass and at least one real repair.
- **User defects** count distinct failed fresh defect IDs. Several cases may cover one user behavior. A missing or unimportable public entry point can leave several user-facing behaviors unsupported.
- **Provider usage** includes every builder, reviewer, and repair session in each completed arm. Provider infrastructure failure interrupts the run and leaves raw logs. A failed evaluator invocation is distinct from an executable probe reporting a product failure.
- **Estimated cost per success** divides the total estimated provider cost for an arm by its final successes. There is one task per run, so a failed arm yields an undefined per-success value. For a cohort, sum costs from all runs, including completed failures, then divide by the number of final successes. Set `pricesUsdPerMillion` by requested model using independently sourced input, cached input, cache-write input, and output rates. The report leaves dollar figures blank when pricing or usable token evidence is absent.

The output includes `protocol.json` with input identities, both arms' attempt and provider evidence, and `report.json` with the paired measurements. Absolute paths in invocation logs identify the actual local run. To replicate, use new output directories and alternate the start order with the spec's `order` field. One pilot on one compatibility slice cannot estimate the relative success rate or establish cost effectiveness. A larger comparison needs several tasks of different difficulty and repeated independent pairs under the same budgets.

The included regression test exercises a failed build and a successful repair in both arms using a fake provider and checks the defect count and cost arithmetic. Run it with `node --test scripts/testbed/matched-comparison/run.test.mjs`.

The [live regexparam pilot](PILOT.md) recorded one success after two repairs in each arm.
