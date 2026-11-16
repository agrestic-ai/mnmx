import {run} from './shared.mjs';
console.log(JSON.stringify(await run(process.argv[2],'visible'),null,2));
