import {pathToFileURL} from 'node:url';import {resolve} from 'node:path';
const root=resolve(process.argv[2]);const m=process.argv.includes('--original')?await(await import('../../evaluator/original-adapter.mjs')).load(root):await import(pathToFileURL(root+'/index.js'));
console.log(JSON.stringify(m.flattie({'':{a:1}})));
