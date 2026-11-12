import fs from 'node:fs/promises';
import {run} from './independent-probes.mjs';
const originalRoot=process.argv[2];
let source=await fs.readFile(originalRoot+'/src/index.js','utf8');
const uri=x=>'data:text/javascript;base64,'+Buffer.from(x).toString('base64');
for(const dep of ['dlv','templite'])source=source.replace("from '"+dep+"'",'from '+JSON.stringify(uri(await fs.readFile(new URL('../../evaluator/'+dep+'-original.mjs',import.meta.url),'utf8'))));
console.log(JSON.stringify(await run(await import(uri(source))),null,2));
