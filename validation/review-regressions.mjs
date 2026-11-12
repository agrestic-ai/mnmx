import {run} from './shared.mjs';
await run(new URL('./review-regressions.json',import.meta.url),process.argv[2]);
