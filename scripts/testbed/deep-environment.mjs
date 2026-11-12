/** Append-only rechecks for service attempts whose original process could not bind loopback. */
import {readFileSync,existsSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {runLoop} from './loop.mjs';
import {checkedAttempts} from './deep-evidence.mjs';
const root=resolve(process.argv[2]??'docs/testbed/deep-5/series-1');
const dir=join(root,'stateful-service');
const read=p=>JSON.parse(readFileSync(p,'utf8'));
for(const a of checkedAttempts(join(dir,'run'))){
 const output=join(dir,`environment-recheck-${a.attempt}`);
 if(existsSync(output)){if(!['pass','exhausted'].includes(read(join(output,'driver.json')).status))throw Error('Incomplete prior recheck');continue;}
 const rows=read(join(a.directory,'check/attempt-0/results.json'));
 if(!rows.every(r=>r.status==='fail'&&r.details?.includes('listen EPERM')))throw Error('Unexpected original failure classification; inspect manually');
 const r=await runLoop({source:join(a.directory,'check/attempt-0/candidate'),bundle:join(dir,'run/requirements'),suiteRoot:join(dir,'visible'),suites:[{id:'visible',cases:join(dir,'visible/visible-cases.json'),command:[process.execPath,join(dir,'visible/visible.mjs'),'{candidate}']}],output,maxRepairs:0,timeoutMs:30000,builder:{handoff:true,timeoutMs:1000}});
 if(r.status==='error')throw Error(r.error);console.log(`Service attempt ${a.attempt}: ${r.status}`);
}
