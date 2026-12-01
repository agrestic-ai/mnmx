import {mkdirSync, readFileSync, readdirSync, statSync, writeFileSync, existsSync} from 'node:fs';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {hash, manifest, read} from './storage.mjs';
import {hashOf} from '@mnmx/engine';

export function candidateIdentity(path) {
  const files = manifest(path);
  const modes = Object.fromEntries(Object.keys(files).map(p=>[p,statSync(join(path,p)).mode & 0o777]));
  return {files,modes,digest:hashOf({files,modes})};
}

export function artifacts(files,captures = {}) {
  return [...Object.entries(files).map(([path,sha256])=>({id:'source:'+path,path,sha256})),
    ...Object.values(captures).map(c=>({id:c.id,path:c.path,sha256:c.sha256}))];
}

export function resolveCitations(review, catalog) {
  for (const a of review.assessments ?? []) {
    if (a.status !== 'unknown' && !a.evidence.length) throw Error('A passed or failed claim needs cited evidence');
  }
  for (const c of citations(review)) {
    if (!c.artifactId) continue;
    const artifact = catalog.find(a=>a.id===c.artifactId);
    if (!artifact) throw Error('Unknown cited artifact: '+c.artifactId);
    Object.assign(c,{path:artifact.path,sha256:artifact.sha256});
  }
}

export function citations(review) {
  return [...review.evidence,...Object.values(review.criteria ?? {}).flatMap(v=>v.evidence),...(review.assessments ?? []).flatMap(a=>a.evidence)];
}

export function planEvidenceInstruction(catalog, location) {
  const example = catalog.length ? ' For example, ' + JSON.stringify(catalog[0].path) + ' has ID ' + JSON.stringify(catalog[0].id) + '.' : '';
  return 'For both plan and goalProposals, copy each evidenceIds entry verbatim from the id field in ' + location + '. Cite the whole artifact. Put line numbers or excerpts in the rationale.' + example;
}

export function checkActionEvidence(response, catalog, location) {
  const ids = new Set(catalog.map(artifact => artifact.id));
  for (const list of ['plan', 'goalProposals']) {
    for (const [index, action] of response[list].entries()) {
      for (const [offset, id] of action.evidenceIds.entries()) {
        if (ids.has(id)) continue;
        const path = id.replace(/:\d+(?::\d+)?(?:-\d+)?$/, '');
        const match = catalog.find(artifact => artifact.path === path || artifact.id === path);
        const correction = match ? ' Use ' + JSON.stringify(match.id) + ' for that artifact.' : '';
        throw Error(list + '[' + index + '].evidenceIds[' + offset + ']: ' + JSON.stringify(id) +
          ' is not a registered artifact ID.' + correction + ' Select an available evidence ID from ' + location + '.');
      }
    }
  }
}

export function requestCapture(s, request) {
  if (typeof request.source !== 'string' || !request.source.trim() || !Number.isSafeInteger(request.allowance) || request.allowance < 0 ||
      typeof request.start !== 'string' || typeof request.end !== 'string' || !Number.isFinite(Date.parse(request.start)) || !Number.isFinite(Date.parse(request.end)) || Date.parse(request.end)<Date.parse(request.start)) {
    throw Error('A capture request needs one source, ordered dates and a nonnegative integer request allowance (zero for retained evidence)');
  }
  s.captureRequest = {...request,id:randomUUID(),stage:s.stage};
  s.status = 'awaiting-capture';
}

export function receiveCapture(s, response, file) {
  const r = s.captureRequest;
  if (!r || r.id !== response.requestId || response.source !== r.source || !Number.isFinite(Date.parse(response.fetchedAt)) ||
      !Number.isSafeInteger(response.requestsUsed) || response.requestsUsed < 0 || response.requestsUsed > r.allowance ||
      typeof response.usageReceipt !== 'string' || !response.usageReceipt.trim()) throw Error('Capture delivery must match the request, fetch time and usage allowance');
  const bytes = readFileSync(file);
  const digest = hash(bytes);
  if (response.sha256 !== undefined && response.sha256 !== digest) throw Error('Delivered capture checksum mismatch');
  const dir = join(s.run,'captures');
  mkdirSync(dir,{recursive:true});
  const path = join(dir,r.id);
  if (!existsSync(path)) writeFileSync(path,bytes,{flag:'wx'});
  else if (hash(readFileSync(path)) !== digest) throw Error('Conflicting capture delivery');
  const id = 'capture:'+r.id;
  s.captures ??= {};
  s.captures[id] = {id,path,sha256:digest,request:r,fetchedAt:response.fetchedAt,requestsUsed:response.requestsUsed,usageReceipt:response.usageReceipt};
  delete s.captureRequest;
}

export function usageSummary(stages) {
  const missing = stages.filter(s=>!s.tokens).map(s=>s.stage);
  const measured = {inputTokens:0,cachedInputTokens:0,outputTokens:0};
  for (const {tokens} of stages) if (tokens) for (const key of Object.keys(measured)) measured[key]+=tokens[key];
  return {stages,missing,measured,total:missing.length ? null : measured};
}

export function verifierReceipt(dir, command, environment) {
  const exitPath = join(dir,'exit.json');
  return {command,environment,exitCode:existsSync(exitPath) ? read(exitPath).code : null,
    stdout:join(dir,'stdout.log'),stderr:join(dir,'stderr.log')};
}

export function verifierEnvironment(settings) {
  const values = settings.verifierEnv ?? {};
  const keys = settings.verifierEnvKeys ?? [];
  if (!Array.isArray(keys) || !values || typeof values !== 'object' || Array.isArray(values) ||
      [...keys,...Object.keys(values)].some(k=>typeof k !== 'string' || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(k)) ||
      Object.values(values).some(v=>typeof v!=='string')) throw Error('Invalid verifier environment configuration');
  return {...Object.fromEntries(keys.filter(k=>Object.hasOwn(process.env,k)).map(k=>[k,process.env[k]])),...values};
}

export function recheckHistory(run) {
  const dir = join(run,'rechecks');
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter(name=>/^\d{8}\.json$/.test(name)).sort().map(name=>read(join(dir,name)));
}

export function loopReceipt(report) {
  return {run:report.run,status:report.status,turns:report.turns.map(t=>({turn:t.turn,status:t.status,
    ...t.receipt,registeredChecks:t.evidence?.checks,remainingEvidence:t.evidence?.remaining}))};
}

export function recordedUsage(run) {
  const stages = readdirSync(run).filter(n=>/^\d+-(review|select)$/.test(n)).sort((a,b)=>parseInt(a)-parseInt(b) || b.localeCompare(a));
  stages.push('plan','goal-decision','implementation');
  const impl = join(run,'implementation');
  if (existsSync(impl)) stages.push(...readdirSync(impl).filter(n=>/^repair-\d+$/.test(n)).sort((a,b)=>Number(a.slice(7))-Number(b.slice(7))).map(n=>join('implementation',n)));
  return usageSummary(stages.filter(n=>existsSync(join(run,n,'invocation.json'))).map(stage=>{
    const usage = join(run,stage,'usage.json');
    return {stage,tokens:existsSync(usage) ? read(usage).tokens : null};
  }));
}
