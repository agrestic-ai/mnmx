import {mkdtempSync,writeFileSync,mkdirSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {spawnSync} from 'node:child_process';
import assert from 'node:assert/strict';
const cli=resolve('index.mjs'),d=mkdtempSync(join(tmpdir(),'rg-repair-'));
try {
 const put=(p,s)=>writeFileSync(join(d,p),s);
 mkdirSync(join(d,'sub','deeper'),{recursive:true});mkdirSync(join(d,'onlydir2'));
 put('u','café\ncafe\na\u0301\n٣\n123\n');put('a','zero\ncat\ntwo\n');put('b','cat\nend\n');
 put('.ignore','onlydir/\nonlydir2/\n');put('onlydir','cat\n');put('onlydir2/x','cat\n');put('sub/.ignore','/ignored\n');put('sub/ignored','cat\n');put('sub/deeper/ignored','cat\n');
 const run=(args)=>spawnSync(process.execPath,[cli,...args],{cwd:d,encoding:'utf8'});
 let r=run(['-n','\\w+','u']);assert.equal(r.stdout,'1:café\n2:cafe\n3:á\n4:٣\n5:123\n');
 r=run(['\\d+','u']);assert.equal(r.stdout,'٣\n123\n');
 r=run(['-w','a','u']);assert.equal(r.status,1);assert.equal(r.stdout,'');
 r=run(['-n','-C','1','cat','a','b']);assert.equal(r.stdout,'a-1-zero\na:2:cat\na-3-two\n--\nb:1:cat\nb-2-end\n');
 r=run(['-n','-C','1','-o','cat','a']);assert.equal(r.stdout,'1-zero\n2:cat\n3-two\n');
 r=run(['--sort','path','cat','.']);assert.ok(r.stdout.includes('./onlydir:cat\n'));assert.ok(r.stdout.includes('./sub/deeper/ignored:cat\n'));assert.ok(!r.stdout.includes('./sub/ignored:'));assert.ok(!r.stdout.includes('./onlydir2/'));
 console.log('repair tests passed');
} finally {rmSync(d,{recursive:true,force:true})}
