/** Append-only heldout evaluation including fully checked attempts interrupted by response-schema errors. */
import {existsSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {checkedAttempts,read} from './deep-evidence.mjs';
import {runLoop} from './loop.mjs';
import {main} from './deep-suite.mjs';
const root=resolve(process.argv[2]??'docs/testbed/deep-5/series-1');
await main('pending',root); // verifies fixed goals, evidence and executed driver sources
const cohort=read(join(root,'cohort.json'));
for(const p of cohort.projects)if(read(join(root,p.name,'run/driver.json')).status==='running')throw Error('All live loops must end first');
for(const p of cohort.projects)for(const a of checkedAttempts(join(root,p.name,'run'))){
 const output=join(root,p.name,`heldout-${a.attempt}`);
 if(existsSync(output)){if(!['pass','exhausted'].includes(read(join(output,'driver.json')).status))throw Error('Incomplete heldout output');continue;}
 const result=await runLoop({source:join(a.directory,'check/attempt-0/candidate'),bundle:p.bundle,suiteRoot:p.evaluator,suites:[{id:'heldout',cases:join(p.evaluator,'heldout-cases.json'),command:[process.execPath,join(p.evaluator,'heldout.mjs'),'{candidate}']}],output,maxRepairs:0,timeoutMs:30000,builder:{handoff:true,timeoutMs:1000}});
 if(result.status==='error')throw Error(result.error);console.log(`${p.name} attempt ${a.attempt}: ${result.status}`);
}
await main('pending',root);
