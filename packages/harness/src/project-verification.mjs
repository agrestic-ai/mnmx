import {existsSync, mkdirSync, readFileSync, realpathSync} from 'node:fs';
import {delimiter, join, relative, resolve, sep} from 'node:path';
import {hostname} from 'node:os';
import {setTimeout as delay} from 'node:timers/promises';
import {isDeepStrictEqual} from 'node:util';
import {hashOf} from '@mnmx/engine';
import {argv, execute} from './process.mjs';
import {remainingTime} from './pacing.mjs';
import {lock, read, save} from './storage.mjs';

function strings(value, name) {
  if (!Array.isArray(value) || value.some(s => typeof s !== 'string' || !s.trim()) ||
      new Set(value).size !== value.length) throw Error('Expected unique strings for '+name);
  return value;
}

function repositoryPath(repository, path) {
  return relative(repository,path).split(sep).join('/') || '.';
}

export function projectDirection(settings, repository) {
  return (settings.direction ?? []).map(({project,goal}) => ({
    project:repositoryPath(repository,project),
    goal,
  }));
}

export function assignment(settings, id, repository) {
  const item = settings.items.find(row => row.id === id);
  if (!item) return null;
  if (item.capturePolicy !== undefined && !['required','follow-up'].includes(item.capturePolicy)) {
    throw Error('Expected capturePolicy to be required or follow-up');
  }
  const direction = projectDirection(settings, repository);
  const inherited = direction.length ? {
    lineage:settings.lineage.map(({project,outcome})=>({project:repositoryPath(repository,project),...(outcome !== undefined && {outcome})})),
    directionHash:hashOf(direction),
    controls:settings.controls.map(({path})=>repositoryPath(repository,path)),
  } : undefined;
  const specs = inherited ? JSON.parse(JSON.stringify(settings.goals)) : JSON.parse(settings.goalsText);
  const goals = {};
  function visit(id) {
    if (Object.hasOwn(goals,id)) return;
    const spec = specs.find(g => g.id === id);
    if (!spec) return;
    Object.defineProperty(goals,id,{value:spec,enumerable:true});
    if (spec.context?.parent) visit(spec.context.parent);
    for (const next of [...(spec.dependsOn ?? []), ...(spec.governedBy ?? []), ...(spec.serves ?? [])]) visit(next);
  }
  visit(item.goal);
  if (inherited) visit(settings.config.outcome);
  const config = settings.config;
  const required = strings(item.evidence ?? [], 'item.evidence');
  const registry = config.verification ?? {};
  const capabilities = strings(registry.capabilities ?? [], 'verification.capabilities');
  if (registry.desktop !== undefined && typeof registry.desktop !== 'boolean') throw Error('Expected boolean verification.desktop');
  if (registry.desktop === false && config.loopCheck) throw Error('Register loopCheck as a scoped runner to disable desktop launches');
  const runners = (registry.runners ?? []).filter(r => strings(r.scopes,'runner.scopes').some(s => required.includes(s)));
  for (const r of runners) {
    argv(r.command,{});
    if (typeof r.id !== 'string' || !r.id.trim() || (r.cwd !== undefined && typeof r.cwd !== 'string') || typeof r.build !== 'string' || !r.build || typeof r.desktop !== 'boolean') throw Error('Each verifier needs id, build and desktop');
    strings(r.requires ?? [], 'runner.requires');
  }
  return {item, goals, ...(inherited && {inherited}), reviewScope:config.scope ?? null, timeoutMs:config.agentTimeoutMs ?? 1200000, loopCheck:config.loopCheck ?? null, desktop:registry.desktop ?? true,
    runners, capabilities:capabilities.filter(c => runners.some(r => r.requires?.includes(c))).sort()};
}

function available(r, spec) {
  return (!r.desktop || spec.desktop) && (r.requires ?? []).every(c => spec.capabilities.includes(c));
}

function runnerDirectory(root,r) {
  return join(root,'verifiers',hashOf([hostname(),r]));
}

export function ready(root, pending, spec) {
  if (pending.revalidate || !pending.evidence || !isDeepStrictEqual(pending.assignment,spec)) return true;
  return spec.runners.some(r => available(r,spec) && r.scopes.some(s => pending.evidence.remaining.includes(s)) &&
    !pending.evidence.checks.some(c => c.host === hostname() && c.registration === hashOf(r)) &&
    !existsSync(join(runnerDirectory(root,r),'unavailable.json')));
}

async function runCheck(r, work, item, dir, timeoutMs, environment) {
  mkdirSync(dir);
  const command = argv(r.command,{workspace:work,node:process.execPath,item:item.id});
  let cwd = resolve(work,r.cwd ?? '.');
  let diagnostic = '';
  try {
    cwd = realpathSync(cwd);
    const exe = command[0];
    const path = exe.includes(sep) ? resolve(cwd,exe) :
      (process.env.PATH ?? '').split(delimiter).map(p=>resolve(cwd,p,exe)).find(existsSync);
    command[0] = realpathSync(path ?? resolve(cwd,exe));
    await execute(command,{cwd,dir,env:environment,timeoutMs:remainingTime(timeoutMs)});
  } catch (error) { diagnostic = error.message; }
  const exit = existsSync(join(dir,'exit.json')) ? read(join(dir,'exit.json')) : {code:null,signal:null,error:diagnostic};
  if (['aborted','interrupted'].includes(exit.error) || diagnostic === 'Run aborted') throw Error(diagnostic);
  const log = join(dir,'stdout.log');
  const assertions = [];
  let started = false;
  let protocolError;
  for (const line of (existsSync(log) ? readFileSync(log,'utf8') : '').split(/\r?\n/)) {
    if (!line.startsWith('MNMX ')) continue;
    let event;
    try { event = JSON.parse(line.slice(5)); }
    catch { protocolError = 'Invalid verifier JSON in '+dir; continue; }
    if (event?.started === true) started = true;
    else if (typeof event?.name === 'string' && event.name.trim() && typeof event.pass === 'boolean' && r.scopes.includes(event.scope)) {
      started = true;
      assertions.push(event);
    } else protocolError = 'Invalid verifier event in '+dir;
  }
  diagnostic = [diagnostic,protocolError].filter(Boolean).join('\n');
  const failure = assertions.find(a => !a.pass);
  const status = failure ? 'assertion-failed' : diagnostic || !assertions.length ? 'unavailable' : 'passed';
  diagnostic = failure?.diagnostic || failure?.name || diagnostic ||
    (assertions.length ? '' : 'Runner exited without reporting an assertion');
  return {runner:r.id,host:hostname(),registration:hashOf(r),build:r.build,scopes:r.scopes,status,started,assertions,exit,diagnostic,cwd,command,environment,directory:dir};
}

export async function verifyCandidate(root, spec, work, dir, timeoutMs, prior = [], environment = {}) {
  const checks = [...prior];
  const required = spec.item.evidence;
  const remaining = () => required.filter(s => !checks.some(c => c.status === 'passed' && c.assertions.some(a => a.scope === s)));
  const ranked = spec.runners.map((runner,index) => ({runner,index,
    validated:existsSync(join(runnerDirectory(root,runner),'validated.json'))}));
  ranked.sort((a,b) => Number(b.validated) - Number(a.validated));
  for (const {index,runner:r} of ranked) {
    if (!available(r,spec) || !r.scopes.some(s => remaining().includes(s))) continue;
    const state = runnerDirectory(root,r);
    mkdirSync(state,{recursive:true});
    const failed = join(state,'unavailable.json');
    if (existsSync(failed)) { checks.push(read(failed)); continue; }
    let release;
    if (!existsSync(join(state,'validated.json'))) {
      try { release = lock(state); }
      catch (e) {
        if (!/locked by|Lock has no owner|reclaiming/.test(e.message)) throw e;
        // Give a short startup probe time to publish its result. Slow probes leave
        // other workers free to try the next runner or claim another item.
        for (let poll=0; poll<10 && existsSync(join(state,'.lock')); poll++) await delay(25);
        if (existsSync(failed)) { checks.push(read(failed)); continue; }
        if (!existsSync(join(state,'validated.json'))) continue;
      }
    }
    try {
      if (existsSync(failed)) { checks.push(read(failed)); continue; }
      const result = await runCheck(r, work, spec.item, join(dir,'verifier-'+index), timeoutMs,environment);
      checks.push(result);
      if (result.status === 'assertion-failed') return {checks, remaining:remaining(), failure:result.diagnostic};
      const file = result.status === 'unavailable' ? failed : join(state,'validated.json');
      // An incomplete run after startup is candidate-specific. Share startup failures only.
      if (result.status === 'passed' || !result.started) {
        try { save(file,{...result,runnerDefinition:r}); } catch (e) { if (e.code !== 'EEXIST') throw e; }
      }
    } finally { release?.(); }
  }
  return {checks, remaining:remaining()};
}
