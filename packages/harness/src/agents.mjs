import {admitAgent} from './pacing.mjs';
import {piReviewProgress} from './pi-progress.mjs';
import {channel} from 'node:diagnostics_channel';
import {existsSync,mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {execute, argv} from './process.mjs';
import {isDeepStrictEqual} from 'node:util';
import {read, save} from './storage.mjs';

export function saveResponse(path, response) {
 try { save(path, response); }
 catch (error) {
  if (error.code !== 'EEXIST' || !isDeepStrictEqual(read(path), response)) throw error;
 }
}

export async function runAgent(adapter, request, schema, prompt, options) {
 if (!request.kind.startsWith('critique-')) return invokeAgent(adapter,request,schema,prompt,options);
 let tokens = null;
 try {
  return await invokeAgent(adapter,request,schema,prompt,{...options,onUsage:usage=>{
   tokens = usage;
   options.onUsage?.(usage);
  }});
 } finally {
  if (existsSync(join(options.dir,'invocation.json'))) save(join(options.dir,'usage.json'),{kind:request.kind,tokens});
 }
}

async function invokeAgent(adapter, request, schema, prompt, {cwd, dir, timeoutMs, onUsage}) {
 const {kind, workspace, bundle, responsePath} = request;
 if (kind.startsWith('critique-')) {
   channel('mnmx.cli.progress').publish({stage: kind, turn: request.turn, attempt: request.attempt, directory: dir});
 }
 const implementation = kind === 'build' || kind === 'repair';
 const projectEdit = kind === 'critique-implement';
 const writable = implementation || projectEdit || !!request.probes;
 const subagents = implementation && request.subagents === true;
 const model = adapter.model ? ['--model', adapter.model] : [];
 const progress = adapter.repeatToolLimit && ['review','critique-review','critique-select','critique-plan'].includes(kind)
   ? piReviewProgress(adapter.repeatToolLimit) : null;
 let command;
 let input = prompt;

 switch (adapter.type) {
  case 'codex':
   if (subagents) input = 'Use collaboration.spawn_agent with fork_turns="none" and model=' + JSON.stringify(request.implementor.model) + ' for every implementation worker. Include the workspace paths and instructions in each fresh worker message.\n\n' + input;
   // Codex loads the parent's saved thread context when spawning a worker.
   command = [adapter.executable, 'exec', '--ignore-user-config', ...(subagents ? [] : ['--ephemeral']), '--skip-git-repo-check',
    ...model, '--sandbox', writable ? 'workspace-write' : 'read-only', '--cd', cwd, '--json',
    '-c', `features.multi_agent=${subagents}`, '-c', `features.multi_agent_v2=${subagents}`,
    '-c', 'approval_policy="never"', ...(kind === 'repair' && request.repairNetworkAccess ? ['-c', 'sandbox_workspace_write.network_access=true'] : []),
    '--output-schema', join(dir, 'response-schema.json'), '--output-last-message', responsePath, '-'];
   break;
  case 'pi': {
   if (subagents) {
    const profiles = join(cwd,'.pi','agents');
    mkdirSync(profiles,{recursive:true});
    writeFileSync(join(profiles,'implementor.md'), [
     '---', 'name: implementor', 'description: Implement the assigned artifact changes.',
     'model: '+JSON.stringify(request.implementor.model), 'tools: read,grep,find,ls,edit,write,bash', '---',
     'Implement your assignment in the supplied artifact directory. Respect the fixed requirements and workspace boundaries.'
    ].join('\n'),{flag:'wx'});
    input = 'Delegate artifact edits using the subagent tool with agent="implementor" and agentScope="project" in the current workspace.\n\n'+input;
   }
   const tools = writable ? 'read,grep,find,ls,edit,write,bash' : 'read,grep,find,ls';
   input += '\nReturn the final JSON object directly in your reply, without Markdown fences. Response schema:\n' + JSON.stringify(schema);
   command = [adapter.executable, '--print', '--mode', progress ? 'json' : 'text', '--no-session', '--no-approve', '--no-context-files', '--no-mcp',
    ...model, '--tools', subagents ? tools + ',subagent' : tools];
   break;
  }
  case 'claude': {
   if (subagents) input = 'Use the Agent tool with general-purpose workers to implement artifact changes. Each worker uses the configured implementor model.\n\n'+input;
   const tools = writable ? 'Read,Glob,Grep,Write,Edit,Bash' : 'Read,Glob,Grep';
   const target = request.probes ? 'probes' : 'artifact';
   command = [adapter.executable, '--print', '--no-session-persistence', '--output-format', 'json',
    '--json-schema', JSON.stringify(schema), ...model,
    ...(subagents ? ['--settings', JSON.stringify({env:{CLAUDE_CODE_SUBAGENT_MODEL:request.implementor.model, CLAUDE_CODE_SUBAGENT_MODEL_FORCE:'1'}})] : []),
    '--strict-mcp-config', '--disable-slash-commands',
    '--setting-sources', 'user', '--permission-mode', 'dontAsk', '--tools', subagents ? tools + ',Agent' : tools,
    '--allowedTools', 'Read(./**)', 'Glob', 'Grep', 'StructuredOutput',
    ...(subagents ? ['Agent'] : []),
    ...(projectEdit ? ['Edit(./**)', 'Write(./**)', 'Bash'] :
      writable ? [`Edit(./${target}/**)`, `Write(./${target}/**)`] : [])];
   break;
  }
  case 'command':
   command = argv(adapter.command, {request:join(dir, 'request.json'), response:responsePath, workspace, bundle, node:process.execPath});
   input = '';
   break;
  default:
   throw Error('Unknown agent adapter: ' + adapter.type);
 }

 writeFileSync(join(dir, 'prompt.txt'), input || prompt, {flag:'wx'});
 timeoutMs = await admitAgent(request,dir,cwd,timeoutMs);
 const output = await execute(command, {cwd, dir, timeoutMs, input, observe:progress?.observe});
 if (adapter.type === 'pi') {
  saveResponse(responsePath, progress ? progress.response() : JSON.parse(output));
 } else if (adapter.type === 'claude') {
  const result = JSON.parse(output);
  if (result?.subtype !== 'success' || result.is_error || !result.structured_output) {
   const said = typeof result?.result === 'string' ? result.result.trim().slice(0, 300) : '';
   throw Error('Claude Code returned no successful structured response' + (said ? ': ' + said : '') + '; see ' + join(dir, 'stdout.log'));
  }
  saveResponse(responsePath, result.structured_output);
  return typeof result.session_id === 'string' ? [result.session_id] : [];
 } else if (adapter.type === 'codex') {
  const sessions = [];
  let usage = null, incomplete = false;
  for (const line of output.split('\n')) {
   let event;
   try { event = JSON.parse(line); } catch { continue; }
   if (onUsage && event?.type === 'turn.completed') {
    const {input_tokens: inputTokens, cached_input_tokens: cachedInputTokens, output_tokens: outputTokens} = event.usage ?? {};
    if ([inputTokens, cachedInputTokens, outputTokens].every(n => Number.isSafeInteger(n) && n >= 0) && cachedInputTokens <= inputTokens) {
     usage ??= {inputTokens:0, cachedInputTokens:0, outputTokens:0};
     usage.inputTokens += inputTokens;
     usage.cachedInputTokens += cachedInputTokens;
     usage.outputTokens += outputTokens;
    } else incomplete = true;
   }
   if (event?.type === 'thread.started' && typeof event.thread_id === 'string') sessions.push(event.thread_id);
  }
  onUsage?.(incomplete ? null : usage);
  return sessions;
 }
 return [];
}
