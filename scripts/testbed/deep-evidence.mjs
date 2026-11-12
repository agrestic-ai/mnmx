import {readdirSync,existsSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
export const read=p=>JSON.parse(readFileSync(p,'utf8'));
/** Include completed checks even when a subsequent malformed review stopped the outer driver. */
export function checkedAttempts(root){
 return readdirSync(root).filter(n=>/^attempt-\d+$/.test(n)).sort((a,b)=>Number(a.slice(8))-Number(b.slice(8))).map(n=>({attempt:Number(n.slice(8)),directory:join(root,n)})).filter(a=>{
  const check=join(a.directory,'check');
  if(!existsSync(join(check,'attempt-0/measurement.json')))throw Error('Incomplete frozen attempt: '+a.directory);
  const driver=read(join(check,'driver.json'));
  if(!['pass','exhausted'].includes(driver.status)||driver.attempts.length!==1||driver.attempts[0].attempt!==0)throw Error('Unfinished or erroneous mechanical check: '+a.directory);
  for(const file of ['artifact.json','results.json','candidate.tar.gz'])if(!existsSync(join(check,'attempt-0',file)))throw Error('Missing frozen evidence: '+file);
  return true;
 });
}
