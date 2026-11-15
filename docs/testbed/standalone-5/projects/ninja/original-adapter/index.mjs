import {spawnSync} from 'node:child_process';
const r=spawnSync('/tmp/agrestic-standalone5-cli/ninja-1.12.1/ninja',process.argv.slice(2),{stdio:'inherit'});if(r.error)throw r.error;process.exit(r.status??1);
