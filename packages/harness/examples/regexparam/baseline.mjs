import {execFileSync} from 'node:child_process';
import {readFileSync, writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';

const provenance=JSON.parse(readFileSync(new URL('./original/provenance.json',import.meta.url)));
const hash=createHash('sha256').update(readFileSync(new URL('./original/index.js',import.meta.url))).digest('hex');
if(hash!==provenance.sourceSha256)throw Error('Pinned original source hash mismatch');
const result={};
for(const split of ['visible','heldout']) {
  const rows=JSON.parse(execFileSync(process.execPath,[fileURLToPath(new URL(`./checks/${split}.mjs`,import.meta.url)),fileURLToPath(new URL('./original',import.meta.url))],{encoding:'utf8'}));
  result[split]=rows;
  if(rows.some(r=>r.status!=='pass'))throw Error(`Pinned original failed ${split}: ${JSON.stringify(rows.filter(r=>r.status!=='pass'))}`);
}
if(process.argv[2])writeFileSync(process.argv[2],JSON.stringify(result,null,2)+'\n',{flag:'wx'});
console.log(JSON.stringify({baseline:'pass',visible:result.visible.length,heldout:result.heldout.length}));
