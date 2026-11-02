import {writeFile} from 'node:fs/promises';
import {createAdapter} from './candidate-adapter.mjs';
const [root,out]=process.argv.slice(2);
const result=await (await createAdapter(root)).extra();
await writeFile(out,JSON.stringify(result,null,2));console.log(result.id,result.status,JSON.stringify({judgment:result.judgment,mechanical:result.mechanical}));
