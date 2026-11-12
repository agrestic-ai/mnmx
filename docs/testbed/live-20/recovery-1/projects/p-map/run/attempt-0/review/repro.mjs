import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const {default:pMap}=await import(pathToFileURL(resolve(process.argv[2],'index.js')));
const visited=[];
try {const result=await pMap([1],value=>{visited.push(value);return Promise.reject(undefined)},{stopOnError:false});console.log(JSON.stringify({status:'fulfilled',result,visited}));}catch(error){console.log(JSON.stringify({status:'rejected',aggregate:error instanceof AggregateError,errorCount:error.errors?.length,firstIsUndefined:error.errors?.[0]===undefined,visited}));}
