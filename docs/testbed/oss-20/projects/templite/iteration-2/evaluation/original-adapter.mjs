import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { run } from './stable-probes.mjs';
const uri = text => 'data:text/javascript;base64,'+Buffer.from(text).toString('base64');
export async function runOriginal(originalRoot) {
 let source = await readFile(resolve(originalRoot,'src/index.js'),'utf8');
 return run(originalRoot,{module:await import(uri(source))});
}
if(process.argv[2]) console.log(JSON.stringify(await runOriginal(process.argv[2]),null,2));
