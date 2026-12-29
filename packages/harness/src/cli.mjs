#!/usr/bin/env node
import {harnessCommands, harnessNotes, help} from './cli-help.mjs';
import {run, resume, report, compare, exportScope, critique, critiqueLoop,recheckCommand,jobsCommand} from './harness.mjs';
import {criterionHistory, reviewProfile} from './critique.mjs';
import {doctor, summary} from './operator.mjs';
import {summaryOnly, watchLoop} from './loop-progress.mjs';
import {liveStatus, requestAbort} from './run-control.mjs';
import {parseArgs} from 'node:util';
import {attachDiagnostics, withDiagnostics} from './diagnostics.mjs';
import {read, save} from './storage.mjs';
import {reviseScope} from './scope.mjs';
import {resolve, join} from 'node:path';
import {repairHookGitEnv} from '@mnmx/engine/project';

async function execute([command, ...args]) {
  let result;
  if (!command || [command,...args].some(a => ['--help', '-h'].includes(a))) {
    return {result: {commands: harnessCommands, notes: harnessNotes}, text: help};
  }
  if (command === 'supervisor') {
    if (args.length !== 3 || !['run','redact'].includes(args[0])) throw Error('Expected supervisor run|redact CONFIG REQUEST');
    const {researchAttempt,redactResearch} = await import('./research-supervisor.mjs');
    if (args[0] === 'redact') return {result:redactResearch(read(args[1]),read(args[2]))};
    const result = await researchAttempt(read(args[1]), read(args[2]));
    return {result, exitCode: result.status === 'completed' ? 0 : 1};
  }
  if (command === 'token-budget') {
    if (args.length !== 1) throw Error('Expected token-budget FILE or token-budget -');
    const {readFileSync} = await import('node:fs');
    const {tokenBudget} = await import('./token-budget.mjs');
    return {result: tokenBudget(JSON.parse(readFileSync(args[0] === '-' ? 0 : args[0], 'utf8')))};
  }
  if (command === 'feedback') {
    const {feedbackCommand} = await import('./feedback.mjs');
    return {result: await feedbackCommand(args)};
  }
  if (command === 'recheck') {
    const result = await recheckCommand(args);
    return {result,exitCode:result.status === 'blocked' ? 1 : 0};
  }
  if (command === 'jobs') return {result:await jobsCommand(args)};
  if (command === 'loop' && ['start','continue','next','respond','apply-early','request-data','supply-data','link-outcome','series','doctor','apply','land','prune','template','next-goal'].includes(args[0])) {
    const {supervisedCommand} = await import('./supervised.mjs');
    const result = await supervisedCommand(args);
    return {result,exitCode:result.ok === false || result.status === 'blocked' ? 1 : 0};
  }
  if (command === 'critique' || command === 'loop') {
    const {positionals, values} = parseArgs({args, allowPositionals: true, options: {
      goal: {type: 'string'}, budget: {type: 'string'}, project: {type: 'string'}, history: {type: 'string'},
      ...(command === 'loop' ? {turns: {type: 'string'}, 'max-repairs': {type: 'string'}} : {'plan-input-token-limit': {type:'string'}})
    }});
    if (values.budget !== undefined) values.budget = Number(values.budget);
    if (command === 'loop') {
      if (positionals.length > 1) throw Error('Expected at most one loop config. See npx --no-install mnmx-harness --help.');
      const {'max-repairs': repairs, ...options} = values;
      const loop = await watchLoop(() => critiqueLoop(positionals[0], {...options, turns: Number(values.turns),
        ...(repairs !== undefined && {maxRepairs: repairs.trim() ? Number(repairs) : NaN})}));
      return {result: loop, exitCode: loop.status === 'completed' ? 0 : 1, ...(summaryOnly() && {text: ''})};
    }
    if (positionals.length !== 1) throw Error('Expected one critique config. See npx --no-install mnmx-harness --help.');
    const {'plan-input-token-limit': limit, ...options} = values;
    if (limit !== undefined) options.planInputTokenLimit = limit.trim() ? Number(limit) : NaN;
    return {result: await critique(positionals[0], options)};
  }
  switch (command) {
    case 'review':
      if (args.length !== 2 || args[0] !== '--profile') throw Error(help);
      return {result: await reviewProfile(args[1])};
    case 'evidence': {
      const {positionals, values} = parseArgs({args, allowPositionals:true, options:{history:{type:'string'}}});
      if (positionals.length !== 1) throw Error(help);
      return {result: criterionHistory(resolve(values.history ?? '.mnmx/critiques'), positionals[0])};
    }
    case 'doctor':
      if (args.length !== 1) throw Error(help);
      result = doctor(args[0]);
      return {result, exitCode: result.ok ? 0 : 1};
    case 'abort':
      if (args.length !== 1) throw Error(help);
      return {result: requestAbort(resolve(args[0]))};
    case 'run':
      if (args.length !== 3 || args[1] !== '--output') throw Error(help);
      result = await run(args[0], args[2]);
      break;
    case 'resume':
      if (args.length !== 1) throw Error(help);
      result = await resume(args[0]);
      break;
    case 'report': {
      const {positionals, values} = parseArgs({args, allowPositionals:true, options:{summary:{type:'boolean'}}});
      if (positionals.length !== 1) throw Error(help);
      result = report(positionals[0]);
      if (values.summary) return {result, text:summary(result), exitCode:result.status === 'pass' ? 0 : result.status === 'evidence-incomplete' ? 2 : 1};
      break;
    }
    case 'compare':
      if (args.length !== 4 || args[2] !== '--output') throw Error(help);
      return {result: await compare(args[0], args[1], args[3])};
    case 'scope-export':
      if (args.length !== 3 || args[1] !== '--output') throw Error(help);
      return {result: exportScope(args[0], args[2])};
    case 'scope-revise': {
      if (args.length !== 5 || args[3] !== '--output') throw Error(help);
      const output = resolve(args[4]);
      save(output, reviseScope(read(resolve(args[0])), resolve(args[1]), read(resolve(args[2]))));
      return {result: {output, qualification: 'Trusted reviewed input; reviewer identity is recorded, not authenticated.'}};
    }
    case 'attach-diagnostics':
      if (args.length !== 3) throw Error(help);
      attachDiagnostics(args[0], args[1], args[2]);
      return {result: withDiagnostics(args[0], read(join(args[0], 'status.json')))};
    case 'status':
      if (args.length !== 1) throw Error(help);
      return {result: withDiagnostics(args[0], liveStatus(resolve(args[0])))};
    default:
      throw Error(help);
  }
  return {result, exitCode: result.status === 'pass' ? 0 : result.status === 'evidence-incomplete' ? 2 : 1};
}

try {
  repairHookGitEnv();
  const args = process.argv.slice(2);
  if (args[0] === '--json') {
    const {runJson} = await import('@mnmx/engine/cli-json');
    process.exitCode = await runJson(args.slice(1), execute);
  } else {
    const {result, text, exitCode = 0} = await execute(args);
    if (text !== '') console.log(text ?? JSON.stringify(result, null, args[0] === 'scope-revise' ? undefined : 2));
    process.exitCode = exitCode;
  }
} catch (error) {
  // Messages thrown as Error or GoalError are written for the reader. Any other kind is a fault, where the stack helps.
  const written = !error.code && ['Error', 'GoalError'].includes(error.name);
  console.error(String(error.code).startsWith('ERR_PARSE_ARGS') ? error.message.split('. ')[0].replace(/\.$/, '') + '. See npx --no-install mnmx-harness --help.' : written ? 'Error: ' + error.message : error.stack ?? String(error));
  process.exitCode = 2;
}
