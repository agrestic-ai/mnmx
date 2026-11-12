import {run} from './extra-probes.mjs';
import {run as nullProbe} from './null-probes.mjs';
console.log(JSON.stringify([...await run(process.argv[2]),...await nullProbe(process.argv[2])],null,2));
