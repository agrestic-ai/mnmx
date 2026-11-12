import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,writeFileSync,rmSync,existsSync,symlinkSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';

const cli=fileURLToPath(new URL('./cli.ts',import.meta.url));
function invoke(directory: string,args: string[]){return spawnSync(process.execPath,[cli,...args],{cwd:directory,encoding:'utf8',timeout:15000});}
function temporary(run:(directory:string)=>void){const directory=mkdtempSync(join(tmpdir(),'agrestic-cli-'));try{run(directory);}finally{rmSync(directory,{recursive:true,force:true});}}

test('CLI help, version and usage do not execute a project config',()=>temporary(directory=>{
 writeFileSync(join(directory,'agrestic.config.mjs'),`throw Error('config executed');`);
 const help=invoke(directory,['--help']);assert.equal(help.status,0);assert.match(help.stdout,/submit GOAL/);
 const version=invoke(directory,['--version']);assert.equal(version.status,0);assert.match(version.stdout,/^\d+\.\d+\.\d+/);
 const invalid=invoke(directory,['destroy']);assert.equal(invalid.status,2);assert.match(JSON.parse(invalid.stderr).error,/Usage/);
 assert.equal(invoke(directory,['read','demo','--config']).status,2);
}));

test('CLI init works without an installed package, never overwrites and absent evidence stays unknown',()=>temporary(directory=>{
 const initialized=invoke(directory,['init']);assert.equal(initialized.status,0,initialized.stderr);assert.equal(JSON.parse(initialized.stdout).mode,'ephemeral-demo');
 const config=readFileSync(join(directory,'agrestic.config.mjs'),'utf8');assert.equal(invoke(directory,['init']).status,2);assert.equal(readFileSync(join(directory,'agrestic.config.mjs'),'utf8'),config);
 const read=invoke(directory,['read','demo']);assert.equal(read.status,0,read.stderr);assert.equal(JSON.parse(read.stdout).goal.id,'demo');
 const checked=invoke(directory,['check','demo']);assert.equal(checked.status,1,checked.stderr);assert.equal(JSON.parse(checked.stdout).verdict,'unknown');
 const submitted=invoke(directory,['submit','demo']);assert.equal(submitted.status,1,submitted.stderr);assert.equal(JSON.parse(submitted.stdout).kind,'reject');
}));

test('CLI tests run only for check/submit; actual pass, failure and submit use engine outcomes',()=>temporary(directory=>{
 assert.equal(invoke(directory,['init']).status,0);
 const packageJson={scripts:{test:`node -e "require('fs').writeFileSync('tested','yes');console.log('test output')"`}};
 writeFileSync(join(directory,'package.json'),JSON.stringify(packageJson));
 const read=invoke(directory,['read','demo']);assert.equal(read.status,0,read.stderr);assert.equal(existsSync(join(directory,'tested')),false);
 const checked=invoke(directory,['check','demo']);assert.equal(checked.status,0,checked.stderr);assert.equal(JSON.parse(checked.stdout).verdict,'pass');assert.match(checked.stderr,/test output/);assert.equal(existsSync(join(directory,'tested')),true);
 const submitted=invoke(directory,['submit','demo']);assert.equal(submitted.status,0,submitted.stderr);assert.equal(JSON.parse(submitted.stdout).kind,'land');
 writeFileSync(join(directory,'package.json'),JSON.stringify({scripts:{test:'node -e "process.exit(1)"'}}));
 const failed=invoke(directory,['check','demo']);assert.equal(failed.status,1,failed.stderr);assert.equal(JSON.parse(failed.stdout).verdict,'fail');
}));

test('CLI config selection and target validation reject accidental broader submissions',()=>temporary(directory=>{
 assert.equal(invoke(directory,['--config','demo.mjs','init']).status,0);
 const read=invoke(directory,['read','demo','--config','demo.mjs']);assert.equal(read.status,0,read.stderr);
 writeFileSync(join(directory,'wrong.mjs'),`import demo from './demo.mjs'; export default async api => {const adapter=await demo(api);const submission=adapter.submission;adapter.submission=async id=>({...await submission(id),goal:'other'});return adapter;};`);
 const wrong=invoke(directory,['check','demo','--config','wrong.mjs']);assert.equal(wrong.status,2);assert.match(JSON.parse(wrong.stderr).error,/exactly the requested goal/);
 writeFileSync(join(directory,'bad.mjs'),'export default {};');assert.equal(invoke(directory,['read','demo','--config','bad.mjs']).status,2);
}));


test('CLI executes through a package-manager bin symlink',()=>temporary(directory=>{
 const linked=join(directory,'agrestic');symlinkSync(cli,linked);
 const result=spawnSync(process.execPath,[linked,'--version'],{cwd:directory,encoding:'utf8',timeout:15000});
 assert.equal(result.status,0,result.stderr);assert.match(result.stdout,/^\d+\.\d+\.\d+/);
}));
