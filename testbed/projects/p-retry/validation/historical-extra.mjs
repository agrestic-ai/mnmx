import {run as independent} from './independent-probes.mjs';
import {run as regression} from './next-cycle-regression-probes.mjs';

const candidate = process.argv[2];
console.log(JSON.stringify([
  ...await independent(candidate),
  ...await regression(candidate),
], null, 2));
