#!/usr/bin/env node
/** Optional local harness adapter. Importing the library never loads this module. */
import {engineCommands, engineNotes, help} from './cli-help.ts';
import {runJson, type CommandResult} from './cli-json.ts';
import {createRequire} from 'node:module';
import {parseArgs} from 'node:util';
import {createStarterFile, initializeGoals, loopConfig, projectQueue} from './project.ts';
import {channel} from 'node:diagnostics_channel';
import {readFileSync,writeFileSync,realpathSync,existsSync,lstatSync} from 'node:fs';
import {basename,dirname,resolve} from 'node:path';
import {pathToFileURL,fileURLToPath} from 'node:url';
import * as mnmx from './index.ts';
import type {ClaimNextRequest,ClaimNextResult,Submission,Preview,Outcome} from './index.ts';
import {firstCommit,ensurePilot,localPilot,localPilotState,pilotCommand} from './pilot.ts';
import {align} from './align.ts';
import {setup} from './setup.ts';
import {reading} from './reading.ts';
import {projectCommand} from './project-command.ts';

export interface CliAdapter {
  engine: {
    claimNext?(request: ClaimNextRequest): Promise<ClaimNextResult>;
    graph?: mnmx.GoalGraph;
    records?(goal: string): Promise<mnmx.Record[]>;
    read(goal: string): Promise<unknown>;
    check(request: Submission<unknown>): Promise<Preview>;
    submit(request: Submission<unknown>): Promise<Outcome>;
  };
  applicationEvents?: (decisionId:string, decision:mnmx.Record) => mnmx.ApplicationEvent[] | Promise<mnmx.ApplicationEvent[]>;
  queue?: (goal: string) => ClaimNextRequest | Promise<ClaimNextRequest>;
  submission?: (goal: string) => Submission<unknown> | Promise<Submission<unknown>>;
}

const pilotScaffold=`// Pilot the committed HEAD with the CLI's Git-backed adapter.
import {fileURLToPath} from 'node:url';
export default ({localPilot}) => localPilot(fileURLToPath(new URL('.', import.meta.url)));
`;

const scaffold=`import {fileURLToPath} from 'node:url';
export default ({localProject}) => localProject(fileURLToPath(new URL('.', import.meta.url)));
`;

const progress = channel('mnmx.cli.progress');

function safeLabel(value: string): string | undefined {
  return /^[\w@.+-]+$/.test(value) && value!=='.' && value!=='..' ? value : undefined;
}

async function execute(args: string[]): Promise<CommandResult> {
  if(['review','loop','jobs','recheck'].includes(args[0] ?? '')){
    if(args[0]==='review' && (args.length!==3 || args[1]!=='--profile')) throw Error('Usage: mnmx review --profile NAME');
    const require=createRequire(resolve('package.json'));
    let entry: string;
    try { entry=require.resolve('@mnmx/harness'); }
    catch { throw Error('Install @mnmx/harness in this project to run reviews and loops.'); }
    const harness=await import(pathToFileURL(entry).href);
    if(args[0]==='recheck'){
      const result=await harness.recheckCommand(args.slice(1));
      return {result,exitCode:result.status==='blocked' ? 1 : 0};
    }
    if(args[0]==='jobs') return {result:await harness.jobsCommand(args.slice(1))};
    if(args[0]==='loop'){
      if(['start','continue','next','respond','apply-early','request-data','supply-data','link-outcome','series','doctor'].includes(args[1] ?? '')){
        if(typeof harness.supervisedCommand!=='function') throw Error('Install the engine and harness from the same revision to run supervised loops.');
        const result = await harness.supervisedCommand(args.slice(1));
        return {result,exitCode:result.ok === false || result.status === 'blocked' ? 1 : 0};
      }
      const {values} = parseArgs({args:args.slice(1), options:{turns:{type:'string'}, goal:{type:'string'},focus:{type:'string'},'host-check':{type:'string'},workers:{type:'string'},status:{type:'boolean'}}});
      if(!existsSync(loopConfig)) throw Error('Run mnmx init --goals from the project root first.');
      if(typeof harness.projectLoops!=='function') throw Error('Update @mnmx/harness to a version supporting initialized loops.');
      if(values.status){
        if(values.turns!==undefined || values.goal!==undefined || values.focus!==undefined || values['host-check']!==undefined || values.workers!==undefined) throw Error('Use mnmx loop --status on its own');
        return {result:await harness.projectLoopStatus(process.cwd())};
      }
      const result=await harness.projectLoops(process.cwd(), {turns:Number(values.turns ?? 1), goal:values.goal,focus:values.focus,hostCheck:values['host-check'],workers:Number(values.workers ?? 1)});
      return {result, exitCode:result.status==='blocked' ? 2 : ['held','pending'].includes(result.status) ? 1 : 0};
    }
    if(typeof harness.reviewProfile!=='function') throw Error('Update @mnmx/harness to a version that supports review profiles.');
    return {result: await harness.reviewProfile(args[2])};
  }
  if(args[0]==='pilot'){return {result: await pilotCommand(args.slice(1))};}
  if(args[0]==='align') return {result: await align(args.slice(1))};
  if(args[0]==='reading') return {result: await reading(args.slice(1))};
  if(args[0]==='setup'){return {result: setup(args.slice(1))};}
  if(args[0]==='project') return projectCommand(args.slice(1), process.cwd());
  if(args.length===1&&(args[0]==='--help'||args[0]==='-h')||args.length===0){return {result: {commands: engineCommands, notes: engineNotes}, text: help};}
  if(args.length===1&&(args[0]==='--version'||args[0]==='-v')){
    const packageJson=JSON.parse(readFileSync(new URL('../package.json',import.meta.url),'utf8')) as {version:string};
    return {result: {version: packageJson.version}, text: packageJson.version+'\n'};
  }
  const positional: string[]=[];let config='mnmx.config.mjs',configured=false;
  let goalsOnly=false;
  let item: string | undefined, claimToken: string | undefined;
  for(let i=0;i<args.length;i++){
    const arg=args[i]!;
    if(arg==='--goals' && args[0]==='init' && !goalsOnly){ goalsOnly=true; }
    else if(arg==='--config'){
      const path=args[++i];if(configured||!path||path.startsWith('-'))throw Error('--config requires one path');
      configured=true;config=path;
    }else if(arg==='--item' || arg==='--claim-token'){
      const value=args[++i];
      if(!value || value.startsWith('-')) throw Error(arg+' requires a value');
      if(arg==='--item' && item===undefined) item=value;
      else if(arg==='--claim-token' && claimToken===undefined) claimToken=value;
      else throw Error('Repeated option '+arg);
    }else if(arg.startsWith('-'))throw Error(`Unknown option: ${arg}. Run mnmx --help to see the supported options.`);
    else positional.push(arg);
  }
  const [command,id]=positional;
  if(item!==undefined || claimToken!==undefined){
    if(!['check','submit'].includes(command??'') || !item || !claimToken) throw Error('Use --item ID and --claim-token TOKEN together on check or submit');
    mnmx.queueScope(item);
  }
  if(command==='init'){
    if(positional.length!==1)throw Error('Usage: mnmx init [--config PATH]');
    const path=resolve(config);
    if(existsSync(path) && !goalsOnly) throw Error('Config already exists: '+path);
    firstCommit(dirname(path),'rerun mnmx init');
    const state=localPilotState(dirname(path));
    ensurePilot(state);
    const project=initializeGoals(dirname(path));
    const created=createStarterFile(path,scaffold);
    if(!created && !goalsOnly) throw Error('Config already exists: '+path);
    const existing=!created && lstatSync(path).isFile() ? readFileSync(path,'utf8') : undefined;
    if(existing===pilotScaffold) writeFileSync(path,scaffold);
    const starter=created || existing===pilotScaffold || existing===scaffold;
    const pilot=starter && !configured ? {goal:'demo',read:'mnmx read demo',check:'mnmx check demo'} : undefined;
    return {result: {...(created && {created:path}), config:path,mode:'git-pilot',state,...project,next:'mnmx loop',...(pilot && {pilot})}};
  }
  const inspect = command==='explain' || command==='outcome';
  if (inspect && positional.length!==3 && !(command==='explain' && positional.length===2)) throw Error('Usage: mnmx '+command+' GOAL '+(command==='explain'?'JOB.json':'DECISION_HASH')+' [--config PATH]');
  if (!inspect && (!['read','check','submit','claim-next'].includes(command??'') || positional.length!==2)) throw Error('Usage: mnmx read|check|submit|claim-next GOAL [--config PATH]');
  progress.publish({stage: 'load-config', goal: id});
  const configUrl = pathToFileURL(resolve(config)).href;
  const loaded: unknown = (await import(configUrl).catch((error: unknown) => {
    if (error instanceof Error && "code" in error && error.code === "ERR_MODULE_NOT_FOUND" &&
        "url" in error && error.url === configUrl) {
      if (configured) throw Error(`Cannot find the config "${config}". Check the path passed to --config.`);
      throw Error("Cannot find mnmx.config.mjs. Run from the project directory or pass --config PATH. For a new setup, run mnmx init in a Git project with a commit.");
    }
    const selected=safeLabel(basename(config)) ?? 'selected config';
    let dependency: string | undefined;
    if(error instanceof Error && 'code' in error && error.code==='ERR_MODULE_NOT_FOUND'){
      if('url' in error && typeof error.url==='string'){
        try {dependency=safeLabel(basename(fileURLToPath(error.url)));} catch { /* Use generic guidance. */ }
      }else{
        const name=/^Cannot find package '([^']+)'/.exec(error.message)?.[1];
        if(name && /^(?:@[\w.-]+\/)?[\w.-]+$/.test(name)) dependency=name;
      }
    }
    if(dependency) throw Error(`Cannot load config "${selected}": missing dependency "${dependency}". Restore the dependency or correct the import.`);
    throw Error(`Cannot load config "${selected}". Check the selected config and its imports.`);
  })).default;
  const adapter: CliAdapter=typeof loaded==='function'?await loaded({...mnmx,localPilot,projectQueue,localProject:(directory:string) => id==='demo' ? localPilot(directory) : projectQueue(directory)}):loaded;
  if(!adapter||typeof adapter!=='object'||!adapter.engine||typeof adapter.engine.read!=='function'||typeof adapter.engine.check!=='function'||typeof adapter.engine.submit!=='function')throw Error('Config must export an adapter with engine.read, engine.check and engine.submit');
  if(command==='explain'){
    if(!adapter.engine.graph) throw Error('The adapter must expose its goal graph');
    const job=JSON.parse(readFileSync(positional.at(-1)!, 'utf8'));
    const goals=positional.length===2 ? adapter.engine.graph.all() : [adapter.engine.graph.get(id!)];
    return {result:goals.flatMap(g=>mnmx.explainCriteria(g,job))};
  }
  if(command==='outcome'){
    if(!adapter.engine.records) throw Error('The adapter must expose verified records');
    const record=(await adapter.engine.records(id!)).find(r => mnmx.recordHash(r)===positional[2] && ['land','reject','override'].includes(r.kind));
    if(!record) throw Error('No matching signed decision in the goal history');
    return {result:mnmx.applicationOutcome(record, await adapter.applicationEvents?.(positional[2]!,record) ?? [])};
  }
  if(command==='claim-next'){
    if(typeof adapter.queue!=='function' || typeof adapter.engine.claimNext!=='function') throw Error('Config must supply queue(goal) and engine.claimNext for claim-next');
    const request=await adapter.queue(id!);
    if(request?.goal!==id) throw Error('queue(goal) must target the requested goal');
    const result=await adapter.engine.claimNext(request);
    return {result, exitCode: result.status==='claimed' ? 0 : 1};
  }
  if(command==='read'){
    progress.publish({stage: 'read', goal: id});
    return {result: await adapter.engine.read(id!)};
  }
  if(typeof adapter.submission!=='function')throw Error('Config must supply submission(goal) for check and submit');
  progress.publish({stage: 'prepare-submission', goal: id});
  let request=await adapter.submission(id!);
  if(!request||request.goal!==id)throw Error('submission(goal) must target exactly the requested goal');
  if(item && claimToken){
    const scope=mnmx.queueScope(item);
    if((request.scope!==undefined && request.scope!==scope) || (request.claimToken!==undefined && request.claimToken!==claimToken)) throw Error('Claim options disagree with the configured submission');
    request={...request, scope, claimToken, requestId:mnmx.hashOf([request.requestId,scope,claimToken])};
  }
  progress.publish({stage: command, goal: id});
  if(command==='check'){
    const result=await adapter.engine.check(request);
    return {result, exitCode: result.verdict==='pass'?0:1};
  }
  const result=await adapter.engine.submit(request);
  const decisionIds=Object.fromEntries(result.records.map(r=>[r.goal,mnmx.recordHash(r)]));
  return {result:{...result,decisionIds}, exitCode: result.kind==='reject'?1:0};
}

export async function main(args: string[]): Promise<number> {
  if (args[0] === '--json') return runJson(args.slice(1), execute);
  const {result, text, exitCode = 0} = await execute(args);
  process.stdout.write(text ?? JSON.stringify(result, null, 2) + '\n');
  return exitCode;
}

if(process.argv[1]&&realpathSync(process.argv[1])===fileURLToPath(import.meta.url)){
  main(process.argv.slice(2)).then(code=>{process.exitCode=code;}).catch((error: unknown)=>{
    process.stderr.write(JSON.stringify({error:error instanceof Error?error.message:String(error)})+'\n');process.exitCode=2;
  });
}
