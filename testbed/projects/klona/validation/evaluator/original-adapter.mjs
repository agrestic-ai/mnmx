import {readFile} from 'node:fs/promises';
import {stripTypeScriptTypes} from 'node:module';
import {join} from 'node:path';
export async function load(root) {
 let source=await readFile(join(root,"src/index.js"),'utf8');
 
 return import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
}
