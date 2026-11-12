import fs from 'node:fs/promises';
import {run} from './independent-probes.mjs';
const originalRoot=process.argv[2];
let source=await fs.readFile(originalRoot+'/src/index.js','utf8');
const uri=x=>'data:text/javascript;base64,'+Buffer.from(x).toString('base64');

console.log(JSON.stringify(await run(await import(uri(source))),null,2));
