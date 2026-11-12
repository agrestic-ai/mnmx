import {pathToFileURL} from 'node:url';import {resolve} from 'node:path';
const root=resolve(process.argv[2]);const m=process.argv.includes('--original')?await(await import('../../evaluator/original-adapter.mjs')).load(root):await import(pathToFileURL(root+'/index.js'));
const a=Array(2),b=m.klona(a);console.log(JSON.stringify({length:b.length,hasIndex0:Object.hasOwn(b,0),valueUndefined:b[0]===undefined}));
