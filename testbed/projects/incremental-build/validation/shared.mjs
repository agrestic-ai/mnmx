import a from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
export {a};
export async function execute(root,cases,tests,kind){
 let mod,loadError;try{mod=await import(pathToFileURL(join(resolve(root),'index.mjs')).href)}catch(e){loadError=e}
 const rows=[];for(let i=0;i<cases.length;i++){const dir=mkdtempSync(join(tmpdir(),'deep-probe-'));try{if(loadError)throw loadError;
 await tests[i](mod,join(dir,'queue.json'));rows.push({...cases[i],status:'pass',details:'All assertions passed.'});
 }catch(e){rows.push({...cases[i],status:'fail',details:String(e.stack||e)})}finally{rmSync(dir,{recursive:true,force:true})}}
 return rows.map(({description,...row})=>row)
}
