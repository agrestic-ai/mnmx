# Deep task-app benchmark

Builder input is `bundle/README.md` and `bundle/goals.json`. Evaluator-only files contain pinned provenance, two fixed suites and source mapping. This TodoMVC-inspired adapted benchmark adds persistence recovery, exact synchronous model APIs, snapshot isolation and undo transitions. It is not upstream API compatibility; baseline is not comparable.

Run `node evaluator/visible.mjs /absolute/candidate` or `node evaluator/heldout.mjs /absolute/candidate`. Each emits a JSON array of ten rows with id, goalId, entryId, status and details. Missing candidate/import errors produce ten fail rows and exit zero. Both suites cover all ten goal acceptance entries, with different model workflows and data. Share `shared.mjs` with disclosed visible files; it has no heldout-specific assertions. There is no candidate implementation in this project.

The UI entry verifies static HTML/module delivery only. Separate browser review is mandatory to substantiate interaction/accessibility/visual claims. Neither a browser run nor upstream baseline has been performed during specification bootstrap. See evaluator/source/evidence-map.md for scope, confidence and adaptation details.
