import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {join,resolve} from 'node:path';
const root=fileURLToPath(new URL('.',import.meta.url));
const cases=JSON.parse(readFileSync(join(root,'retained-cases.json'),'utf8'));
const pins=JSON.parse(readFileSync(join(root,'retained-probes.json'),'utf8'));
const target=resolve(process.argv[2]);const rows=[];
for(const c of cases){let status='infrastructure',detail='Probe was not evaluated';try{
 const p=pins.find(p=>p.id===c.id);if(!p)throw Error('Missing retained probe pin');
 const file=join(root,p.file);if(createHash('sha256').update(readFileSync(file)).digest('hex')!==p.sha256)throw Error('Retained probe bytes changed');
 const result=spawnSync(process.execPath,[file,target],{encoding:'utf8',timeout:60000,maxBuffer:8*1024*1024});
 if(result.error||result.status!==0||result.signal)throw Error('Retained probe process failure: '+JSON.stringify({error:result.error?.message,status:result.status,signal:result.signal,stderr:result.stderr?.slice(-3000)}));
 const observed=JSON.parse(result.stdout);
 if(!observed||Array.isArray(observed)||Object.keys(observed).sort().join(',')!=='detail,status'||!['pass','fail','infrastructure'].includes(observed.status)||typeof observed.detail!=='string')throw Error('Invalid retained probe result');
 status=observed.status;detail=observed.detail;if(status==='infrastructure'&&result.stderr?.trim())detail+='\nProbe stderr: '+result.stderr.trim().slice(-3000);
 }catch(e){detail=String(e.message);}
 rows.push({id:c.id,goalId:c.goalId,entryId:c.entryId,status,detail});
}
console.log(JSON.stringify(rows));
