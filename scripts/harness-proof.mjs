#!/usr/bin/env node
/** Install packed packages into another repository and execute the live example. */
import {execFileSync, spawnSync} from 'node:child_process';
import {cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join, resolve, sep} from 'node:path';
import {fileURLToPath} from 'node:url';

const repo=fileURLToPath(new URL('../',import.meta.url));
const args=process.argv.slice(2);
if(args.includes('--help')) {
  console.log('Usage: node scripts/harness-proof.mjs [NEW_EXTERNAL_DIRECTORY] [--repair] [--setup-only]\nCreates a separate Git repository, installs local npm tarballs, validates the original, then runs live agents. Requires authenticated codex on PATH; CODEX_EXECUTABLE may override its path.');
  process.exit(0);
}
const unknown=args.filter(a=>a.startsWith('--')&&!['--repair','--setup-only'].includes(a));
if(unknown.length)throw Error('Unknown option: '+unknown.join(', '));
const positions=args.filter(a=>!a.startsWith('--'));
if(positions.length>1)throw Error('Only one output directory may be supplied');
const target=positions.length?resolve(positions[0]):mkdtempSync(join(tmpdir(),'agrestic-regexparam-'));
if(target===resolve(repo)||target.startsWith(resolve(repo)+sep))throw Error('Proof project must be outside the Agrestic checkout');
if(positions.length&&existsSync(target))throw Error('Refusing to reuse an existing external project');
mkdirSync(target,{recursive:true});
const env={...process.env,npm_config_cache:join(target,'package-artifacts','npm-cache'),PATH:dirname(process.execPath)+(process.platform==='win32'?';':':')+(process.env.PATH||'')};
const run=(exe,argv,cwd=repo)=>execFileSync(exe,argv,{cwd,env,stdio:'inherit'});
const capture=(exe,argv,cwd=repo)=>execFileSync(exe,argv,{cwd,env,encoding:'utf8'});
const npm=process.platform==='win32'?'npm.cmd':'npm';
const packed=join(target,'package-artifacts');mkdirSync(packed);
run(npm,['run','build']);
const pack=cwd=>{
  const result=JSON.parse(capture(npm,['pack','--ignore-scripts','--json','--pack-destination',packed],cwd));
  if(result.length!==1)throw Error('Expected one packed package');
  return join(packed,result[0].filename);
};
const engineTar=pack(repo),harnessTar=pack(join(repo,'packages/harness'));
cpSync(join(repo,'packages/harness/examples/regexparam'),target,{recursive:true});
writeFileSync(join(target,'package.json'),JSON.stringify({name:'agrestic-regexparam-external-proof',private:true,type:'module'},null,2)+'\n');
writeFileSync(join(target,'.gitignore'),'node_modules/\nruns/\npackage-artifacts/\n');
run('git',['init','--quiet'],target);
run(npm,['install','--offline','--ignore-scripts','--no-audit','--no-fund',engineTar,harnessTar],target);
if(process.env.CODEX_EXECUTABLE) {
  for(const name of ['agrestic-harness.json','agrestic-harness.repair.json']) {
    const path=join(target,name),config=JSON.parse(readFileSync(path));
    for(const agent of Object.values(config.agents))agent.executable=process.env.CODEX_EXECUTABLE;
    writeFileSync(path,JSON.stringify(config,null,2)+'\n');
  }
}
run(process.execPath,['baseline.mjs','baseline-executed.json'],target);
const mode=args.includes('--repair')?'repair':'fresh';
const config=mode==='repair'?'agrestic-harness.repair.json':'agrestic-harness.json';
const installed=join(target,'node_modules/@agrestic/harness');
const packageInfo=JSON.parse(readFileSync(join(installed,'package.json')));
const cli=join(installed,typeof packageInfo.bin==='string'?packageInfo.bin:packageInfo.bin['agrestic-harness']);
const command=[process.execPath,cli,'run',config,'--output',`./runs/${mode}-1`];
writeFileSync(join(target,'proof-setup.json'),JSON.stringify({version:1,created:new Date().toISOString(),project:target,mode,packages:{engine:engineTar,harness:harnessTar},command,setupOnly:args.includes('--setup-only')},null,2)+'\n');
console.log(`External proof project: ${target}`);
console.log(`Run command: agrestic-harness run ${config} --output ./runs/${mode}-1`);
if(!args.includes('--setup-only')) {
  const child=spawnSync(command[0],command.slice(1),{cwd:target,env,stdio:'inherit'});
  if(child.error)throw child.error;
  process.exitCode=child.status??1;
}
