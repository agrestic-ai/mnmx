import {mkdirSync, readFileSync, readdirSync, statSync, writeFileSync, existsSync} from 'node:fs';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {hash, manifest, read} from './storage.mjs';
import {validateCapture} from './critique-contracts.mjs';
import {hashOf} from '@mnmx/engine';

export function candidateIdentity(path) {
  const files = manifest(path);
  const modes = Object.fromEntries(Object.keys(files).map(p=>[p,statSync(join(path,p)).mode & 0o777]));
  return {files,modes,digest:hashOf({files,modes})};
}

export function artifacts(files,captures = {},prefix = 'source') {
  return [...Object.entries(files).map(([path,sha256])=>({id:prefix+':'+path,path,sha256})),
    ...Object.values(captures).map(c=>({id:c.id,path:c.path,sha256:c.sha256}))];
}

function resolveArtifact(citation, catalog, artifactId) {
  const exact = catalog.find(artifact => artifact.id === artifactId);
  if (exact) return exact;
  // Older guidance described captures as source:run-.../captures/ID.
  if (!/^source:run-[^/]+\/captures\/[^/]+$/.test(artifactId)) return;
  const suffix = '/' + artifactId.slice('source:'.length);
  const matches = catalog.filter(artifact => artifact.id.startsWith('capture:') && artifact.path.endsWith(suffix));
  if (matches.length !== 1) return;
  citation.originalArtifactId = artifactId;
  return matches[0];
}

export function resolveCitations(review, catalog, matchesSnapshot, mismatch = 'Critique evidence does not match the project snapshot') {
  const followUps = [];
  function verifyEvidence(owner, subject) {
    const before = followUps.length;
    owner.evidence = owner.evidence.filter(citation => {
      let {artifactId} = citation;
      if (!artifactId && citation.sha256) {
        const matches = catalog.filter(artifact => artifact.id.startsWith('capture:') &&
          artifact.path === citation.path && artifact.sha256 === citation.sha256);
        if (matches.length === 1) artifactId = matches[0].id;
      }
      if (artifactId) {
        const artifact = resolveArtifact(citation, catalog, artifactId);
        if (!artifact) {
          followUps.push({subject, citation, reason:'Unknown or ambiguous artifact ID'});
          return false;
        }
        Object.assign(citation, {artifactId:artifact.id, path:artifact.path, sha256:artifact.sha256});
      }
      if (matchesSnapshot(citation)) return true;
      // Keep the finding and acceptance gates strict. Individual criteria and
      // assessments already have an explicit unknown state for missing evidence.
      if (owner === review && citation.quote !== undefined) throw Error(mismatch + ': ' + citation.path);
      followUps.push({subject, citation, reason:'Citation does not match the retained evidence'});
      return false;
    });
    return followUps.length > before;
  }

  if (verifyEvidence(review, 'Review finding')) {
    review.summary = 'Part of the review finding remains unverified. Recover and check the cited evidence.';
    review.gap = null;
    review.nextStep = null;
  }
  for (const [subject, criterion] of Object.entries(review.criteria ?? {})) {
    if (verifyEvidence(criterion, subject)) {
      criterion.unverified = [criterion.unverified,
        criterion.demonstrated && 'Unverified claim: ' + criterion.demonstrated,
        'Recover and check the cited evidence.'].filter(Boolean).join(' ');
      criterion.demonstrated = null;
      criterion.build = null;
    }
  }
  for (const assessment of review.assessments ?? []) {
    const missing = verifyEvidence(assessment, assessment.claim);
    if (missing || (assessment.status !== 'unknown' && !assessment.evidence.length)) {
      if (!missing) followUps.push({subject:assessment.claim, reason:'No evidence cited'});
      assessment.status = 'unknown';
      assessment.basis = 'Recover and check the evidence for this claim. ' + assessment.basis;
    }
  }
  if (followUps.length) review.evidenceFollowUps = followUps;
}

export function requiresEvidenceFollowUp(reviews) {
  return reviews.some(review => review.evidenceFollowUps?.length ||
    review.assessments?.some(assessment => assessment.status === 'unknown'));
}

function recoverExcerpt(citation, source, sha256) {
  const submitted = citation.quote;
  const whitespace = /[ \t\r\n]+/g;
  const needle = submitted.replace(whitespace, ' ');
  if (!needle.trim()) return false;
  const folded = source.replace(whitespace, ' ');
  const index = folded.indexOf(needle);
  if (index < 0 || folded.indexOf(needle, index + 1) !== -1) return false;

  // Map the unique match back to half-open UTF-16 offsets in the original text.
  let start = index, end = index + needle.length;
  for (const run of source.matchAll(whitespace)) {
    if (run.index >= end) break;
    if (run.index < start) start += run[0].length - 1;
    end += run[0].length - 1;
  }
  citation.quote = source.slice(start, end);
  citation.recovery = {submitted, start, end, sha256, reason:'Unique match after folding whitespace'};
  return true;
}

export function matchesReviewSnapshot(citation, files, captures, root) {
  const {artifactId, path, quote, sha256} = citation;
  const capture = captures?.[artifactId];
  if (capture && capture.path === path) {
    return existsSync(path) && sha256 === capture.sha256 && hash(readFileSync(path)) === sha256;
  }
  if (!Object.hasOwn(files, path)) return false;
  if (sha256 !== undefined && sha256 !== files[path]) return false;
  if (quote === undefined) return sha256 !== undefined;
  const bytes = readFileSync(join(root, path));
  if (hash(bytes) !== files[path]) return false;
  const source = bytes.toString('utf8');
  return source.includes(quote) || recoverExcerpt(citation, source, files[path]);
}

export function planEvidenceInstruction(catalog, location) {
  const example = catalog.length ? ' For example, ' + JSON.stringify(catalog[0].path) + ' has ID ' + JSON.stringify(catalog[0].id) + '.' : '';
  return 'For both plan and goalProposals, copy each evidenceIds entry verbatim from the id field in ' + location + '. Cite the whole artifact. Put line numbers or excerpts in the rationale.' + example;
}

export class UnknownPlanArtifact extends Error {}

export function checkActionEvidence(response, catalog, location) {
  const ids = new Set(catalog.map(artifact => artifact.id));
  for (const list of ['plan', 'goalProposals']) {
    for (const [index, action] of response[list].entries()) {
      for (const [offset, id] of action.evidenceIds.entries()) {
        if (ids.has(id)) continue;
        const path = id.replace(/:\d+(?::\d+)?(?:-\d+)?$/, '');
        const match = catalog.find(artifact => artifact.path === path || artifact.id === path);
        const correction = match ? ' Use ' + JSON.stringify(match.id) + ' for that artifact.' : '';
        throw new UnknownPlanArtifact(list + '[' + index + '].evidenceIds[' + offset + ']: ' + JSON.stringify(id) +
          ' is not a registered artifact ID.' + correction + ' Select an available evidence ID from ' + location + '.');
      }
    }
  }
}

export function planCapture(s, acquire) {
  if (acquire.windowNeeded !== undefined) {
    s.status = 'awaiting-capture-window';
    s.captureWindow = acquire;
  } else requestCapture(s,acquire);
}

export function requestCapture(s, request) {
  const {token,...capture} = request;
  validateCapture(capture);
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
  stages.push('plan','plan-correction','goal-decision','implementation');
  const impl = join(run,'implementation');
  if (existsSync(impl)) stages.push(...readdirSync(impl).filter(n=>/^repair-\d+$/.test(n)).sort((a,b)=>Number(a.slice(7))-Number(b.slice(7))).map(n=>join('implementation',n)));
  return usageSummary(stages.filter(n=>existsSync(join(run,n,'invocation.json'))).map(stage=>{
    const usage = join(run,stage,'usage.json');
    return {stage,tokens:existsSync(usage) ? read(usage).tokens : null};
  }));
}
