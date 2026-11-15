#!/usr/bin/env node
import {run,resume,report} from './harness.mjs';
import {read} from './storage.mjs';
import {resolve,join} from 'node:path';
const help=`Usage:
  agrestic-harness run CONFIG.json --output RUN_DIRECTORY
  agrestic-harness resume RUN_DIRECTORY
  agrestic-harness status RUN_DIRECTORY
  agrestic-harness report RUN_DIRECTORY

Each run freezes goals/checks and preserves every agent execution and candidate.
Resume reuses completed stages; interrupted executions remain as evidence.
Codex adapters launch fresh codex exec sessions; command adapters receive {request}.
Exit: 0 pass (or status/help), 1 completed but not accepted, 2 execution/config error.
`;
try{
 const [command,...args]=process.argv.slice(2);let result;
 if(!command||['--help','-h'].includes(command)){console.log(help);}
 else if(command==='run'){if(args.length!==3||args[1]!=='--output')throw Error(help);result=await run(args[0],args[2]);}
 else if(command==='resume'){if(args.length!==1)throw Error(help);result=await resume(args[0]);}
 else if(command==='report'){if(args.length!==1)throw Error(help);result=report(args[0]);}
 else if(command==='status'){if(args.length!==1)throw Error(help);console.log(JSON.stringify(read(join(resolve(args[0]),'status.json')),null,2));}
 else throw Error(help);
 if(result){console.log(JSON.stringify(result,null,2));process.exitCode=result.status==='pass'?0:result.status==='evidence-incomplete'?2:1;}
}catch(e){console.error(e.stack??String(e));process.exitCode=2;}
