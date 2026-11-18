import { compatibilitySlice } from "@agrestic/engine/stdlib";

export default compatibilitySlice({
  project: "p-map",
  scope: "README.md",
  owner: "op:kyle",
  nextReview: { on: "replay-evaluated" },
  focus: "Bound mapping concurrency while preserving input ordering and the specified failure behavior.",
  behaviors: {
    order: "Results preserve input order despite differing completion times and mapper receives indices.",
    empty: "Empty iterable resolves to an empty array.",
    promises: "Input promise values are awaited before mapping.",
    bound: "concurrency bounds simultaneous mapper invocations.",
    "async-source": "Async iterable sources are accepted.",
    skip: "pMapSkip removes only skipped positions while keeping other result order.",
    reject: "By default mapper rejection rejects the returned promise with the original error.",
    aggregate: "stopOnError false runs all items and rejects AggregateError containing failures in input order.",
    validate: "Invalid concurrency and non-function mapper reject TypeError.",
    abort: "Already aborted signals reject with the signal reason and do not invoke mapper.",
  },
});
