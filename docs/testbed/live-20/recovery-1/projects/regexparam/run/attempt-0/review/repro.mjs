import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const {inject}=await import(pathToFileURL(resolve(process.argv[2],'index.js')));
console.log(JSON.stringify({route:'/a/:id/:opt?/*',values:{},expected:'/a/:id',observed:inject('/a/:id/:opt?/*',{})}));
