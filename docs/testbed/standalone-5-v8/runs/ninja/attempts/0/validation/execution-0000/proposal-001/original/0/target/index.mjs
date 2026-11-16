import {readFileSync as readPinnedOriginal} from 'node:fs';
import {createHash as hashPinnedOriginal} from 'node:crypto';
const originalBytes=readPinnedOriginal("/tmp/agrestic-standalone5-cli/ninja-1.12.1/ninja");
if(hashPinnedOriginal('sha256').update(originalBytes).digest('hex')!=="9c90a4883646ec6912906c89d64e9468304ee262453258532f87600d5a22ad81")throw Error('Pinned original binary changed');
import {spawnSync} from 'node:child_process';
const r=spawnSync('/tmp/agrestic-standalone5-cli/ninja-1.12.1/ninja',process.argv.slice(2),{stdio:'inherit'});if(r.error)throw r.error;process.exit(r.status??1);
