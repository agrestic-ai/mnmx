#!/usr/bin/env node
import {run,resume,report,exportScope} from './harness.mjs';
import {attachDiagnostics,withDiagnostics} from './diagnostics.mjs';
import {read,save} from './storage.mjs';
import {reviseScope} from './scope.mjs';
import {resolve,join} from 'node:path';
const help=`Usage:
  agrestic-harness run CONFIG.json --output RUN_DIRECTORY
  agrestic-harness resume RUN_DIRECTORY
  agrestic-harness status RUN_DIRECTORY
  agrestic-harness report RUN_DIRECTORY
  agrestic-harness attach-diagnostics RUN_DIRECTORY SUITE TARGET_SUMMARY.json
  agrestic-harness scope-export RUN_DIRECTORY --output NEW_LEDGER.json
  agrestic-harness scope-revise LEDGER.json GOALS_DIRECTORY REVISION.json --output NEW_LEDGER.json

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
 else if(command==='scope-export'){if(args.length!==3||args[1]!=='--output')throw Error(help);console.log(JSON.stringify(exportScope(args[0],args[2]),null,2));}
 else if(command==='scope-revise'){if(args.length!==5||args[3]!=='--output')throw Error(help);save(resolve(args[4]),reviseScope(read(resolve(args[0])),resolve(args[1]),read(resolve(args[2]))));console.log(JSON.stringify({output:resolve(args[4]),qualification:'Trusted reviewed input; reviewer identity is recorded, not authenticated.'}));}
 else if(command==='attach-diagnostics'){
   if(args.length!==3)throw Error(help);
   attachDiagnostics(args[0],args[1],args[2]);
   console.log(JSON.stringify(withDiagnostics(args[0],read(join(args[0],'status.json'))),null,2));
 }
 else if(command==='status'){if(args.length!==1)throw Error(help);console.log(JSON.stringify(withDiagnostics(args[0],read(join(resolve(args[0]),'status.json'))),null,2));}
 else throw Error(help);
 if(result){console.log(JSON.stringify(result,null,2));process.exitCode=result.status==='pass'?0:result.status==='evidence-incomplete'?2:1;}
}catch(e){console.error(e.stack??String(e));process.exitCode=2;}
