import {readFileSync as readPinnedOriginal} from 'node:fs';
import {createHash as hashPinnedOriginal} from 'node:crypto';
const originalBytes=readPinnedOriginal("/tmp/agrestic-standalone5-cli/jq-1.7.1/jq");
if(hashPinnedOriginal('sha256').update(originalBytes).digest('hex')!=="2597af6dc3d140a7e1c3ebbdbef1774270a0153de4005f5eb97bb988472d1cdc")throw Error('Pinned original binary changed');
import {spawnSync} from 'node:child_process';
const r=spawnSync('/tmp/agrestic-standalone5-cli/jq-1.7.1/jq',process.argv.slice(2),{stdio:'inherit'});if(r.error)throw r.error;process.exit(r.status??1);
