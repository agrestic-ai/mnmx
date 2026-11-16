import {run} from './shared.mjs';
console.log(JSON.stringify(await run(process.argv[2],'heldout'),null,2));
