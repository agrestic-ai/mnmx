import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
const cli=path.resolve(import.meta.dirname,'index.mjs');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'rg-slice-'));
function file(name,content){let p=path.join(dir,name);fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,content);}
function run(args,input=''){let r=spawnSync(process.execPath,[cli,...args],{cwd:dir,input,encoding:'utf8'});return {out:r.stdout,err:r.stderr,status:r.status};}
file('one.txt','cat\nDog\ncatapult\n');file('two.txt','one\ncat\nthree\nfour\ncat\nsix\n');
test('stdin, Unicode classes, line endings and status',()=>{assert.deepEqual(run(['-n','\\d'], '2\n٢\n²\n'),{out:'1:2\n2:٢\n',err:'',status:0});assert.equal(run(['.'],'a\u2028b\r\n').out,'a\u2028b\r\n');assert.equal(run(['z'],'a').status,1);});
test('pattern order, word, whole, inversion and counts',()=>{assert.equal(run(['-o','-e','a','-e','ab'],'ab').out,'a\n');assert.equal(run(['-w','cat'],'\u200ccat\ncat\u200d\ncat!\n').out,'cat!\n');assert.equal(run(['-x','a|ab'],'ab\n').out,'ab\n');assert.equal(run(['-vo','cat'],'dog\ncat\n').out,'dog\n');assert.equal(run(['-c','cat'],'cat cat\ncat\n').out,'2\n');});
test('context sides, separated groups and prefixes',()=>{assert.equal(run(['-n','-A','1','-C','2','cat','two.txt']).out,'1-one\n2:cat\n3-three\n4-four\n5:cat\n6-six\n');assert.equal(run(['-n','-A','1','cat','two.txt']).out,'2:cat\n3-three\n--\n5:cat\n6-six\n');});
test('traversal, ignore precedence, glob override and hidden',()=>{file('.git/config','cat\n');file('.ignore','ignored.txt\n*.log\n');file('.gitignore','!sub/a.log\n');file('sub/a.log','cat\n');file('ignored.txt','cat\n');file('.hidden','cat\n');file('cache/x.txt','cat\n');file('sub/cache/y.txt','cat\n');assert.equal(run(['-l','cat','.']).out.includes('sub/a.log'),false);assert.equal(run(['-l','-g','ignored.txt','cat','.']).out,'./ignored.txt\n');assert.equal(run(['--hidden','-l','-g','.git/config','cat','.']).out,'./.git/config\n');let out=run(['-l','-g','!**/cache','cat','.']).out;assert.equal(out.includes('/cache/'),false);});
test('errors and quiet short circuit',()=>{assert.equal(run(['--constructor','cat']).status,2);assert.equal(run(['[']).status,2);assert.equal(run(['-q','cat','one.txt','missing']).status,0);assert.equal(run(['-q','cat','one.txt','missing']).err,'');assert.equal(run(['cat','missing']).status,2);});
test('explicit operand order, binary and context-only matching',()=>{file('binary','cat\0x\n');assert.equal(run(['--sort','path','-l','cat','two.txt','one.txt']).out,'two.txt\none.txt\n');assert.equal(run(['-a','cat','binary']).out,'cat\0x\n');assert.equal(run(['-o','-A','1','cat','one.txt']).out,'cat\nDog\ncat\n');});
