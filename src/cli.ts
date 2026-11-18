#!/usr/bin/env node
/** Optional local harness adapter. Importing the library never loads this module. */
import {readFileSync,writeFileSync,realpathSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL,fileURLToPath} from 'node:url';
import * as agrestic from './index.ts';
import type {Submission,Preview,Outcome} from './index.ts';
import {setup} from './setup.ts';

export interface CliAdapter {
  engine: {
    read(goal: string): Promise<unknown>;
    check(request: Submission<unknown>): Promise<Preview>;
    submit(request: Submission<unknown>): Promise<Outcome>;
  };
  submission?: (goal: string) => Submission<unknown> | Promise<Submission<unknown>>;
}

const help=`Usage: agrestic <command> [goal] [--config PATH]

  init          Create a non-overwriting, ephemeral demo configuration
  setup [DIR]   Use Sol to create/update goal-driven AGENTS.md guidance
  read GOAL     Read the configured engine's goal (does not run submission)
  check GOAL    Prepare evidence and preview the submission without landing
  submit GOAL   Explicitly submit through the configured engine
  --help        Show this help
  --version     Show the package version

Default config: ./agrestic.config.mjs (trusted executable JavaScript).
Setup options: --dry-run, --model MODEL (default gpt-6.1-sol), --codex PATH.
Setup requires an authenticated Codex CLI; it does not load the engine config.
Export an adapter {engine, submission(goal)} or an async factory receiving the
Agrestic API. Results are JSON. Exit: 0 success; 1 failing/unknown check or rejected
submission; 2 usage, configuration or execution error.
`;

const scaffold=`// Ephemeral demonstration: each CLI invocation creates a new MemoryStore and keys.
// For durable operation, configure GitStore, retained keys and real candidate changes.
// The CLI supplies the API so this works with npx without a local package install.
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';

export default async ({Engine, MemoryStore, KeyRing, ed25519Signer, goal, attest}) => {
  const trust = new KeyRing();
  const identity = id => {
    const key = ed25519Signer(id);
    trust.add(id, key.publicKey);
    return key.signer;
  };
  const signer = identity('engine:demo');
  const actor = identity('agent:demo');
  identity('op:demo');
  const runner = identity('runner:demo-tests');
  const store = new MemoryStore();
  const base = store.seed('main', {'demo.txt': 'before'});
  const engine = new Engine({store, signer, trust, goals: [goal({
    id: 'demo', owner: 'op:demo', workspace: 'main',
    statement: 'The working directory npm test command passes (ephemeral demo).',
    nextReview: {on: 'next demonstration'},
    measure: {from: 'artifact:demo-tests', version: 1, unit: 'passing runs', value: result => result.passed},
    hold: {min: 1},
  })]});
  return {engine, async submission(id) {
    const change = {files: {'demo.txt': 'after'}};
    const subject = await store.candidate('main', base, base, change);
    const inputs = [];
    const cwd = fileURLToPath(new URL('.', import.meta.url));
    // Missing package.json means absent evidence, so check returns unknown.
    // These tests describe this working directory, not a durable Git candidate.
    if (existsSync(new URL('./package.json', import.meta.url))) {
      const tested = spawnSync(process.platform === 'win32' ? 'npm.cmd' : 'npm', ['test'], {
        cwd, encoding: 'utf8', timeout: 60000, maxBuffer: 4 * 1024 * 1024,
      });
      if (tested.stdout) process.stderr.write(tested.stdout);
      if (tested.stderr) process.stderr.write(tested.stderr);
      if (tested.error) throw tested.error;
      inputs.push(attest(runner, {name: 'artifact:demo-tests', subject, content: {passed: tested.status === 0 ? 1 : 0}}));
    }
    return {requestId: 'demo-submission', goal: id, base, change, actor,
      onBehalfOf: 'op:demo', why: 'Explicit ephemeral CLI demonstration', inputs};
  }};
};
`;

function output(value: unknown) {process.stdout.write(JSON.stringify(value, null, 2)+'\n');}

export async function main(args: string[]): Promise<number> {
  if(args[0]==='setup'){output(setup(args.slice(1)));return 0;}
  if(args.length===1&&(args[0]==='--help'||args[0]==='-h')||args.length===0){process.stdout.write(help);return 0;}
  if(args.length===1&&(args[0]==='--version'||args[0]==='-v')){
    const packageJson=JSON.parse(readFileSync(new URL('../package.json',import.meta.url),'utf8')) as {version:string};
    process.stdout.write(packageJson.version+'\n');return 0;
  }
  const positional: string[]=[];let config='agrestic.config.mjs',configured=false;
  for(let i=0;i<args.length;i++){
    const arg=args[i]!;
    if(arg==='--config'){
      const path=args[++i];if(configured||!path||path.startsWith('-'))throw Error('--config requires one path');
      configured=true;config=path;
    }else if(arg.startsWith('-'))throw Error('Unknown option: '+arg);
    else positional.push(arg);
  }
  const [command,id]=positional;
  if(command==='init'){
    if(positional.length!==1)throw Error('Usage: agrestic init [--config PATH]');
    const path=resolve(config);writeFileSync(path,scaffold,{flag:'wx'});
    output({created:path,mode:'ephemeral-demo',next:'agrestic read demo'});return 0;
  }
  if(!['read','check','submit'].includes(command??'')||positional.length!==2)throw Error('Usage: agrestic read|check|submit GOAL [--config PATH]');
  const loaded: unknown=(await import(pathToFileURL(resolve(config)).href)).default;
  const adapter: CliAdapter=typeof loaded==='function'?await loaded(agrestic):loaded;
  if(!adapter||typeof adapter!=='object'||!adapter.engine||typeof adapter.engine.read!=='function'||typeof adapter.engine.check!=='function'||typeof adapter.engine.submit!=='function')throw Error('Config must export an adapter with engine.read, engine.check and engine.submit');
  if(command==='read'){output(await adapter.engine.read(id!));return 0;}
  if(typeof adapter.submission!=='function')throw Error('Config must supply submission(goal) for check and submit');
  const request=await adapter.submission(id!);
  if(!request||request.goal!==id)throw Error('submission(goal) must target exactly the requested goal');
  if(command==='check'){const result=await adapter.engine.check(request);output(result);return result.verdict==='pass'?0:1;}
  const result=await adapter.engine.submit(request);output(result);return result.kind==='reject'?1:0;
}

if(process.argv[1]&&realpathSync(process.argv[1])===fileURLToPath(import.meta.url)){
  main(process.argv.slice(2)).then(code=>{process.exitCode=code;}).catch((error: unknown)=>{
    process.stderr.write(JSON.stringify({error:error instanceof Error?error.message:String(error)})+'\n');process.exitCode=2;
  });
}
