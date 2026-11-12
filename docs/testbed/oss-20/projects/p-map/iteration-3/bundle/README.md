# p-map: scoped reconstruction requirements

Implement a Node.js ESM package for Node >=22, with package.json declaring type module and root index.js. No build step may be necessary to import index.js. Public surface: Default pMap(iterable,mapper(value,index),options?) -> Promise<Array>. Iterable may be synchronous or asynchronous, values may be promises. options concurrency (positive integer or Infinity; default Infinity), stopOnError (default true), signal. Named pMapSkip sentinel omits a mapped item.

Read every goals.json entry as an independently required observable contract. It is an array of Agrestic goal specs: id is stable identity, statement is intent, acceptance maps stable kebab-case entry IDs to observable requirements; owner is metadata, nextReview schedules review, hold.max=0 and measure.demonstrated=true request demonstrated acceptance. Consumers hydrate each object with the engine goal() factory; the package itself must not import Agrestic. Runtime dependencies are allowed when declared; no original source is supplied. Every listed goal and entry is required; excluded behavior is outside this reconstruction scope. APIs or options not listed are not required.

Excluded: pMapIterable streaming/backpressure, pMapStop early-stop sentinel, settled and keyed variants, exotic async iterator races, TypeScript declarations.

Use behaviorally meaningful tests. Requirements specify public behavior and leave internal representation and algorithms free. Timing tests should use generous margins; deadlines describe scheduling intent, not hard realtime guarantees.
