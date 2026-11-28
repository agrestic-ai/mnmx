import {mkdirSync, readFileSync} from 'node:fs';
import {join} from 'node:path';
import {runAgent,saveResponse} from './agents.mjs';
import {responseSchema, validateResponse} from './contracts.mjs';
import {hash, manifest, read, save, verify} from './storage.mjs';

// The coordinator chooses the next assignment. Each worker runs through its
// configured adapter, even when the coordinator's CLI cannot host that runtime.
export async function runWorkerLoop(manager, builder, request, boundaries, {cwd,dir,timeoutMs}) {
 const {requestHash:parentRequestHash,responsePath,...base} = request;
 const history = [];
 const sessions = [];
 const deadline = Date.now() + timeoutMs;
 async function turn(adapter, name, body, instructions) {
  const turnDir = join(dir, name+'-'+history.length);
  mkdirSync(turnDir);
  const message = {...body, parentRequestHash, responsePath:join(turnDir,'response.json')};
  message.requestHash = hash(JSON.stringify(message));
  const requestFile = join(turnDir,'request.json');
  save(requestFile, message);
  const digest = hash(readFileSync(requestFile));
  const goals = manifest(request.bundle);
  const schema = responseSchema(message.kind,{requestHash:message.requestHash});
  save(join(turnDir,'response-schema.json'),schema);
  const prompt = instructions+' '+boundaries+' Return JSON matching the supplied schema.\n\nRequest:\n'+JSON.stringify(message,null,2)+'\n';
  const remaining = deadline-Date.now();
  if (remaining <= 0) throw Error('Delegated implementation timed out');
  const providerSessions = await runAgent(adapter,message,schema,prompt,{cwd,dir:turnDir,timeoutMs:remaining});
  verify(request.bundle,goals);
  if (request.repairCheckManifest) verify(join(cwd,'repair-checks'),request.repairCheckManifest.files);
  if (hash(readFileSync(requestFile)) !== digest) throw Error('Agent request changed');
  const response = read(message.responsePath);
  validateResponse(message,response);
  save(join(turnDir,'provenance.json'),{role:name,adapter:adapter.type,requestedModel:adapter.model??null,providerSessions});
  if (name==='orchestrator') sessions.push(...providerSessions);
  return response;
 }

 for (;;) {
  const before = manifest(request.workspace);
  const decision = await turn(manager,'orchestrator',{...base,kind:'coordinate',implementationKind:request.kind,history},
   'Manage this implementation. Inspect the current artifact and the plan or repair feedback. Leave artifact edits to workers. Set nextTask to a concrete implementation assignment for the configured worker; the harness will launch it. After inspecting completed work, assign follow-ups or set nextTask to null and summarize the verified result.');
  verify(request.workspace,before);
  if (decision.nextTask===null) {
   if (!history.length) throw Error('Orchestrator finished without dispatching an implementor');
   saveResponse(responsePath,{requestHash:parentRequestHash,summary:decision.summary});
   return sessions;
  }
  const {subagentPrompt, implementor, ...input} = base;
  const worker = await turn(builder,'implementor',{...input,subagents:false,assignment:decision.nextTask},
   'You are the implementor worker. Carry out the assigned changes in the artifact directory using the fixed requirements, plan and applicable repair feedback. Work directly, run the relevant checks and return your results.');
  history.push({assignment:decision.nextTask,summary:worker.summary});
 }
}
