import {mkdtempSync,writeFileSync,mkdirSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {spawnSync} from 'node:child_process';
import assert from 'node:assert/strict';
const cli=resolve('index.mjs'), d=mkdtempSync(join(tmpdir(),'rg-slice-'));
try {
 mkdirSync(join(d,'.git')); mkdirSync(join(d,'sub')); writeFileSync(join(d,'a.txt'),'alpha\nBeta\nalpha beta\nend'); writeFileSync(join(d,'sub','b.txt'),'none\nalpha\n'); writeFileSync(join(d,'.hidden'),'alpha\n'); writeFileSync(join(d,'.ignore'),'skip.txt\n');writeFileSync(join(d,'skip.txt'),'alpha\n');writeFileSync(join(d,'bin'),'alpha\0here\n');
 function run(args,input){return spawnSync(process.execPath,[cli,...args],{cwd:d,input,encoding:'utf8'})}
 let r=run(['-n','alpha','a.txt']);assert.equal(r.stdout,'1:alpha\n3:alpha beta\n');assert.equal(r.status,0);
 r=run(['-i','-x','beta','a.txt']);assert.equal(r.stdout,'Beta\n');
 r=run(['-F','-e','alpha','-e','none','--sort','path','.']);assert.equal(r.stdout,'./a.txt:alpha\n./a.txt:alpha beta\n./sub/b.txt:none\n./sub/b.txt:alpha\n');
 r=run(['-n','-C','1','alpha','a.txt']);assert.equal(r.stdout,'1:alpha\n2-Beta\n3:alpha beta\n4-end\n');
 r=run(['-c','-v','alpha','a.txt']);assert.equal(r.stdout,'2\n');
 r=run(['-o','a+','a.txt']);assert.ok(r.stdout.includes('a\n'));
 r=run(['-H','hello'], 'hello\n');assert.equal(r.stdout,'<stdin>:hello\n');
 r=run(['--hidden','-g','*.txt','alpha','.']);assert.ok(r.stdout.includes('./sub/b.txt:alpha'));assert.ok(!r.stdout.includes('skip.txt'));
 r=run(['-a','alpha','.']);assert.ok(r.stdout.includes('alpha\0here'));
 r=run(['[','a.txt']);assert.equal(r.status,2);assert.ok(r.stderr);
 r=run(['-q','absent','a.txt']);assert.equal(r.status,1);assert.equal(r.stdout,'');
 console.log('self-tests passed');
} finally {rmSync(d,{recursive:true,force:true})}
