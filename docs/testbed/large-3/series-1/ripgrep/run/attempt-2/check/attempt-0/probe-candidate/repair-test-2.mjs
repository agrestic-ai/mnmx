import {spawnSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
const cli=fileURLToPath(new URL('./index.mjs',import.meta.url));
function check(pattern,input,expected,args=[]){const r=spawnSync(process.execPath,[cli,...args,pattern,'-'],{input,encoding:'utf8'});assert.equal(r.status,expected?0:1,`${pattern}: ${r.stderr}`);assert.equal(r.stdout,expected,pattern)}
const lines='cat́\ncafé\n１２٣\nαβ\n!\n';
check('[\\W]+',lines,'!\n');
check('[\\D]+',lines,'cat́\ncafé\nαβ\n!\n');
check('\\bcat\\b',lines,'');
check('\\bcat\\b','cat!\nécat\ncat́\n','cat!\n');
check('\\Bcat\\B','écatα\ncat!\n','écatα\n');
check('\\p{Greek}+',lines,'αβ\n');
check('[[:alpha:]]+',lines,'cat́\ncafé\n');
check('[^\\W]+',lines,'cat́\ncafé\n１２٣\nαβ\n');
check('[\\W0-9]+','α\n!\n3\n','!\n3\n');
check('[[:digit:]\\p{Greek}]+','α\n3\n!\n','α\n3\n');
check('cat','cat́\ncat!\n','cat!\n',['-w']);
console.log('repair 2 regex regressions passed');
