# Review an outcome in use

## Detect work that misses the outcome

The critique harness retains the choices available at each investigation. It flags active goals with a critique question that went unexamined during a busy period, even outside the current job. In `projectGoals`, `reviewCoverage` counts investigations and `progressReview` describes engine outcomes. A run of assigned reviews can explain why a goal was excluded. Check the assignment rule before expanding scope. Compare continuing with a different approach, name a bounded test and record the result and next review.

Read `const {progress, withoutRecentWork} = await engine.signals(goalId)`. The engine counts distinct signed lands on the goal and its serving branches. It tracks change in the goal's own smoothed target quantity, with the sign oriented toward improvement. A busy week also highlights active branches without a land. Check whether they needed work and whether the chooser could reach them.

For an outcome measured by the host, import `reviewProgress` from `@mnmx/engine`. Supply `{asOf, attempts}` with zoned timestamps. Each opportunity has a unique `id`, `at`, optional signed `change` in one consistent unit, and optional `available` for whether the option was offered. Omit unknown observations. Use zero for measured absence of change. Repeat IDs must agree. A review examines the trailing seven and thirty days separately. Four attempts trigger assessment by default. When fewer than half have observations, investigate the evidence gap. With enough evidence, compare net movement and the optional `minimumRate` per measured attempt. Set `open: false` for a satisfied outcome. These signals advise the reviewer and leave admission policy intact.

The four helpers in `@mnmx/engine/stdlib` return advisory goal specs. Wrap the ones your project adopts with `goal.with({owner, nextReview})`. Choose a durable goal ID. References such as `board.legibility#compositing` retain their meaning across reviews. Each helper puts its rubric into the goal's critique question so the installed harness supplies it to the reviewer.

## Try the first two goals in a consumer repository

From a fresh directory with Node 22.18 or later and the paired engine and harness packages installed, run:

```sh
cp -R node_modules/@mnmx/engine/examples/station-board/. .
mkdir -p captures
node board.mjs Central > captures/Central.svg
node board.mjs Harbor > captures/Harbor.svg
node board.mjs Market > captures/Market.svg
npx --no-install mnmx-harness critique critique.config.mjs --goal board.legibility --budget 1
npx --no-install mnmx-harness critique critique.config.mjs --goal board.delivery --budget 1
npx --no-install mnmx-harness evidence 'board.legibility#recognition'
```

The example's default reviewer needs an authenticated Codex installation. Open the SVG at its intrinsic size for visual review. The dispatch sheet establishes the expected destination and platform. The normal command produces the sign a passenger reads. Inspecting the SVG text alone can establish that a label reached the file. Its legibility needs a rendered view. If the reviewer cannot view it, record that criterion as unknown.

Each turn spends one goal investigation on the named anchor and one other scenario selected by the reviewer within that investigation. Use the most recent criterion observations and the available scenario inventory to pick the second case. Record the choice and rationale before inspection. If a capture or time is missing, record the gap. In a larger project, avoid encoding a predetermined second case in the critique question.

For moving imagery, capture the final crop at normal viewing size across approach, contact and departure. Ask the viewer to describe the action before comparing with the promise. A caption can supply an action the viewer never sees. Score recognition separately from the continuity of the terrain around the subject. The project can explicitly declare a deliberate highlight.

For a functional outcome, retain the public invocation, starting state and evidence at the consumer for the same attempt. When claiming that a changed input caused the result, replay both inputs from matched starting states. A forced intermediate state establishes only the path exercised from that state onward.

## Follow-on goals

```js
import {boundedUnattendedProgress, representativeCoverage} from '@mnmx/engine/stdlib';

const coverage = representativeCoverage({
  id:'board.coverage', anchor:'weekday Central departures',
  population:'stations open for passenger service',
  reference:'the dated operating timetable issued by transit operations',
  slices:'line and time of day', unknowns:'stations pending reopening',
});
const progress = boundedUnattendedProgress({
  id:'board.refresh', anchor:'the weekday morning refresh',
  schedule:'the registered five-minute dispatch job', unit:'one admitted timetable revision',
  limits:'two eligible wakes including one permitted pacing wait',
  terminal:'the published sign matches the admitted revision in an independent reader',
  failureScope:'the station with the invalid dispatch record',
});
```

Record eligible, observed and missing counts per slice, including slices with zero observations. Keep unresolved identities explicit. An aggregate from the observed board cannot enumerate omitted stations. For scheduled work, bind the independent terminal read to the initiating schedule, revision and same run across wakes. An assisted finish or valid deferral has its own outcome. Rehearse isolation by timing out one station and observing another eligible station finish within policy.

## Evidence and feedback

Use the initialized queue's `verification.runners[].scopes` in `mnmx/loop.json` for checks that an independent command can establish. A simulated arrival, screenshot and ordinary-play observation can support different scopes. Use a pinned harness replay case for a repeatable input and expected machine result. Promote a criterion to a hold only when the owner adopts it and a runner establishes it. For external observations, use `feedback submit` and `feedback triage`. Route a failure against an existing commitment to queue work, a new preference to goal maintenance, and incomplete observations to evidence collection.

## Evaluate discovery and diagnosis separately

Freeze the pre-correction candidate and its then-current goals. Give both loops the same scenario inventory, time and call allowance. Withhold the owner's report, later acceptance edits, repair and answer key. Save the two scenario choices before releasing evidence. Score selection against the cases that expose the issue. Then supply identical anonymized evidence to both reviewers, including the missed cases. Score each criterion against the held-out judgments. Record missed issues, false alarms on repaired and unaffected controls, reproducible locations, elapsed time and model calls. Keep the two scores even when selection misses but diagnosis succeeds. A supplied capture cannot establish prospective discovery.

For operational evaluation, replay a retained failed receipt and compare it with an independently verified scheduled success when available. Record missing real-wake evidence as unknown. A mock-clock run supports local pacing and reservation behavior.

Set `capturePolicy: "follow-up"` in `mnmx/loop.json` to let the planner pursue independently supported improvements while missing observations stay open. This default covers generated goals, configured items and feedback in that project. An explicit item policy takes precedence. If the planner still requests a capture, the receipt retains it as follow-up and the registered checks run. Claims keep their recorded status. The request grants no acquisition authority. Use `"required"` for an item that must wait for requested evidence. This is the default when both settings are absent.
