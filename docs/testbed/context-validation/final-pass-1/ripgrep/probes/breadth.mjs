import {run} from './shared.mjs';
await run(new URL('./breadth-cases.json',import.meta.url),process.argv[2]);
