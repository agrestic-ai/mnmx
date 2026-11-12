import {run} from './shared.mjs';
await run(new URL('./heldout-cases.json',import.meta.url),process.argv[2]);
