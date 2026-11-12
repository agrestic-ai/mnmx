import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {writeFile} from 'node:fs/promises';
const [adapter,root,out]=process.argv.slice(2);
const {defaultSelection}=await import(pathToFileURL(adapter));let observation,result;
try{observation=await defaultSelection(root);if(observation?.status)result={id:'X24',goals:['series','goal.unit'],...observation};else{if(observation.mode==='current')assert.deepEqual(observation.values,[200]);else if(observation.mode==='separated'){assert.ok(Array.isArray(observation.series));assert.ok(observation.series.length>0);let current=false;for(const s of observation.series){const key=`${s.version}:${s.unit}`,expected={'1:items':[2],'2:items':[20],'2:seconds':[200]}[key];assert.ok(expected);assert.deepEqual(s.values,expected);if(key==='2:seconds')current=true;}assert.ok(current);}else if(observation.mode==='refused'){assert.equal(observation.ambiguityExplicit,true);assert.ok(observation.reason);}else assert.fail('Default output must select current identity, explicitly separate, or refuse ambiguity');result={id:'X24',goals:['series','goal.unit'],status:'pass',observation};}}
catch(e){result={id:'X24',goals:['series','goal.unit'],status:e.name==='AssertionError'?'fail':'untested',error:e.stack,observation};}
await writeFile(out,JSON.stringify({suite:'Default selection new effective13',results:[result]},null,2));console.log(JSON.stringify(result,null,2));
