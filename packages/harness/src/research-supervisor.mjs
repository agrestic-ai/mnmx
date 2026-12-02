import {existsSync, mkdirSync, readFileSync, statSync, unlinkSync, rmSync} from 'node:fs';
import {isAbsolute, join} from 'node:path';
import {hostname} from 'node:os';
import {execFileSync} from 'node:child_process';
import {alive, hash, lock, read, save} from './storage.mjs';
import {execute} from './process.mjs';
import {tokenBudget} from './token-budget.mjs';

const model = 'gpt-6-luna';
const disabled = ['shell_tool','apps','plugins','multi_agent','multi_agent_v2','browser_use',
  'computer_use','view_image','image_generation','hooks','memories','shell_snapshot','goals',
  'sleep_tool','workspace_dependencies','in_app_browser'];

function codexArgs(config, job, dir) {
  const settings = {approval_policy:'never', forced_login_method:'chatgpt', project_doc_max_bytes:0,
    'features.skip_host_skill_discovery':true, web_search:job.search, model_reasoning_effort:job.reasoning ?? 'low'};
  for (const name of disabled) settings['features.' + name] = false;
  const args = [config.codex,'--no-daemon','exec','--ignore-user-config','--ignore-rules','--ephemeral',
    '--skip-git-repo-check','--sandbox','read-only','--json','--color','never','-m',model];
  for (const [name,value] of Object.entries(settings)) args.push('-c', name + '=' + JSON.stringify(value));
  if (job.domains?.length) args.push('-c','tools.web_search={allowed_domains=' +
    JSON.stringify(job.domains) + ', context_size="low"}');
  if (job.schema) args.push('--output-schema',join(dir,'schema.json'));
  return [...args,'-'];
}

function summarize(eventsPath) {
  const usage = {inputTokens:0,cachedInputTokens:0,cacheWriteTokens:0,outputTokens:0};
  let turns = 0, message, failed = false, metered = true;
  for (const line of readFileSync(eventsPath,'utf8').split('\n').filter(Boolean)) {
    let e;
    try { e = JSON.parse(line); } catch { failed = true; continue; }
    if (e.type === 'item.completed' && e.item?.type === 'agent_message') message = e.item.text;
    if (['error','turn.failed'].includes(e.type)) failed = true;
    if (e.type !== 'turn.completed') continue;
    turns++;
    const u = e.usage ?? {};
    const sample = {inputTokens:u.input_tokens, cachedInputTokens:u.cached_input_tokens,
      cacheWriteTokens:u.cache_write_input_tokens ?? 0, outputTokens:u.output_tokens};
    try {
      tokenBudget({model,usage:sample});
      for (const name of Object.keys(usage)) usage[name] += sample[name];
    } catch { metered = false; }
  }
  return {usage: turns && metered ? usage : null, message, complete: turns > 0 && !failed};
}

function fingerprint(value) {
  return hash(JSON.stringify(value, (_key,v) => v && typeof v === 'object' && !Array.isArray(v)
    ? Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])) : v));
}

export async function researchAttempt(config, job) {
  for (const name of ['root','codex','ledger']) if (!isAbsolute(config[name])) throw Error('Expected absolute '+name);
  for (const name of ['dailyLimitNanoUsd','timeoutMs'])
    if (!Number.isSafeInteger(config[name]) || config[name] < 1) throw Error('Invalid '+name);
  if (![job.key,job.stage,job.prompt].every(v=>typeof v === 'string' && v.trim())) throw Error('Missing job key, stage or prompt');
  if (!['disabled','cached','live'].includes(job.search) || !['none','low','medium','high'].includes(job.reasoning ?? 'low'))
    throw Error('Invalid research policy');
  if (job.domains !== undefined && (!Array.isArray(job.domains) || job.domains.some(d=>typeof d !== 'string' || !/^[a-z0-9.-]+$/i.test(d)))) throw Error('Invalid allowed domains');
  if (job.search === 'cached' && !job.domains?.length) throw Error('Cached research requires allowed domains');
  const projection = tokenBudget({model,usage:job.projectedUsage}).estimatedNanoUsd;
  if (!projection) throw Error('Expected a positive research reservation');
  const dir = join(config.root,hash(JSON.stringify([job.stage,job.key])));
  mkdirSync(dir,{recursive:true,mode:0o700});
  const unlock = lock(dir);
  try {
    const path = name => join(dir,name);
    if (existsSync(path('redacted.json'))) return {status:'redacted',attempt:dir,replayed:true};
    const digest = fingerprint({job,model});
    if (!existsSync(path('request.json'))) save(path('request.json'),{digest,key:job.key,stage:job.stage});
    if (read(path('request.json')).digest !== digest) throw Error('Research key already bound to different input');
    const eventsPath = path('stdout.log'), answerPath = path('answer.json');
    if (existsSync(path('receipt.json'))) {
      const receipt = read(path('receipt.json'));
      if (receipt.status === 'completed' && (hash(readFileSync(eventsPath)) !== receipt.eventsHash ||
          hash(readFileSync(answerPath)) !== receipt.answerHash)) throw Error('Retained research output changed');
      return {...receipt,replayed:true};
    }
    const base = {key:job.key,stage:job.stage,attempt:dir,model,dailyLimitNanoUsd:config.dailyLimitNanoUsd};
    function ledger(action, detail) {
      return JSON.parse(execFileSync(config.ledger,[action],{input:JSON.stringify({...base,...detail}),encoding:'utf8',timeout:30000}));
    }
    if (!existsSync(path('admission.json'))) {
      const decision = ledger('reserve',{status:'reserved',estimatedNanoUsd:projection,usage:job.projectedUsage});
      if (decision.allowed !== true) return {status:'denied',attempt:dir,replayed:false};
      save(path('admission.json'),{...base,estimatedNanoUsd:projection});
    }
    const replayed = existsSync(path('invocation.json'));
    if (!replayed) {
      // execute creates empty streams before publishing the immutable invocation marker.
      for (const name of ['stdout.log','stderr.log']) {
        if (!existsSync(path(name))) continue;
        if (statSync(path(name)).size) throw Error('Unexpected research output before launch');
        unlinkSync(path(name));
      }
      if (job.schema && !existsSync(path('schema.json'))) save(path('schema.json'),job.schema);
      const cwd = path('workspace');
      mkdirSync(cwd,{recursive:true,mode:0o700});
      const env = Object.fromEntries(['HOME','PATH','USER','LOGNAME','TMPDIR','LANG','LC_ALL','CODEX_HOME']
        .filter(k=>process.env[k] !== undefined).map(k=>[k,process.env[k]]));
      try {
        await execute(codexArgs(config,job,dir),{cwd,dir,timeoutMs:config.timeoutMs,input:job.prompt,env,inheritEnv:false});
      } catch (e) {
        if (!existsSync(path('exit.json'))) throw e;
      }
    }
    const exit = existsSync(path('exit.json')) ? read(path('exit.json')) : null;
    if (!exit && existsSync(path('process.json'))) {
      const process = read(path('process.json'));
      if (process.host !== hostname() || alive(process.pid)) throw Error('Prior research process may still be active');
    }
    const {usage,message,complete} = summarize(eventsPath);
    let answer;
    if (complete && (!exit || (exit.code === 0 && !exit.error))) {
      try { answer = JSON.parse(message); } catch { /* Retain failed evidence and settle observed usage. */ }
    }
    const status = answer !== undefined ? 'completed' : 'blocked';
    if (status === 'completed' && !existsSync(answerPath)) save(answerPath,answer);
    if (status === 'completed' && fingerprint(read(answerPath)) !== fingerprint(answer)) throw Error('Retained answer differs from events');
    const estimatedNanoUsd = usage ? tokenBudget({model,usage}).estimatedNanoUsd : projection;
    const receipt = {...base,status,usage,estimatedNanoUsd,eventsPath,answerPath,
      eventsHash:hash(readFileSync(eventsPath)),answerHash:status === 'completed' ? hash(readFileSync(answerPath)) : null};
    if (ledger('settle',{status:usage ? 'measured' : 'usage_unknown',usage,estimatedNanoUsd}).ok !== true)
      throw Error('Research settlement unconfirmed; retry with the same key');
    save(path('receipt.json'),receipt);
    return {...receipt,replayed};
  } finally { unlock(); }
}

// Keep the keyed directory and a tombstone so a replay cannot re-create erased evidence.
export function redactResearch(config, {key,stage}) {
  if (!isAbsolute(config.root) || ![key,stage].every(v=>typeof v === 'string' && v.trim()))
    throw Error('Expected research root, key and stage');
  const dir = join(config.root,hash(JSON.stringify([stage,key])));
  const unlock = lock(dir);
  try {
    if (!existsSync(join(dir,'receipt.json')) && !existsSync(join(dir,'redacted.json')))
      throw Error('Settle the research attempt before redaction');
    if (!existsSync(join(dir,'redacted.json'))) save(join(dir,'redacted.json'),{at:new Date().toISOString()});
    for (const name of ['stdout.log','stderr.log','answer.json','workspace','schema.json','receipt.json','invocation.json','request.json','admission.json'])
      rmSync(join(dir,name),{force:true,recursive:true});
    return {status:'redacted',attempt:dir};
  } finally { unlock(); }
}
