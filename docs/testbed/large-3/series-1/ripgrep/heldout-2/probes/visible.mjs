import {run} from './shared.mjs';
await run(new URL('./visible-cases.json',import.meta.url),process.argv[2]);
