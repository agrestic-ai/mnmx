import {artifacts,matchesReviewSnapshot,UnknownPlanArtifact,checkActionEvidence,planEvidenceInstruction,planCapture,recordedUsage,resolveCitations,requiresEvidenceFollowUp,usageSummary} from './review-evidence.mjs';
import {existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, statSync} from 'node:fs';
import {dirname, join, resolve, sep} from 'node:path';
import {tmpdir} from 'node:os';
import {Worker} from 'node:worker_threads';
import * as engine from '@mnmx/engine';
import {goal, GoalGraph, hashOf} from '@mnmx/engine';
import {maintainProjectGoals} from '@mnmx/engine/stdlib';
import {runAgent} from './agents.mjs';
import {existing, normalizeAgent, readGoals, readSetup} from './contracts.mjs';
import {captureInstruction, criterionFields, goalDecision, responseContract, selection, synthesis, validate} from './critique-contracts.mjs';
import {projectManifest, reviewScope, snapshotProject} from './critique-project.mjs';
import {measureSnapshot, previousFindings, profileOptions, reserveDailyAttempt} from './review-profile.mjs';
import {hash, ignoreFolder, lock, read, save, verify} from './storage.mjs';

export async function loadCritique(configPath, defaults) {
  if (!defaults && !configPath.endsWith('.json')) {
    // Goal modules often import other goal modules. A fresh module cache must cover the whole tree.
    return new Promise((resolve, reject) => {
      // An inline import also works for API callers running Node with --input-type.
      const loader = import.meta.resolve('./critique-config.mjs');
      const worker = new Worker(`import(${JSON.stringify(loader)})`, {eval: true, workerData: configPath});
      worker.once('message', settings => { resolve(settings); void worker.terminate(); });
      worker.once('error', reject);
      worker.once('exit', code => reject(Error('Critique config exited before returning settings: ' + code)));
    });
  }
  return critiqueSettings(configPath, defaults ?? readSetup(configPath, 'It holds the loop settings. A short one that works:\n{"version": 1, "source": ".", "bundle": "goals"}'));
}

export function configuredGoals(configPath, config) {
  if (config?.version !== 1) throw Error('Expected "version": 1 in ' + configPath);
  let goals;
  if (config.engine) goals = config.engine.graph.all();
  else if (config.goals) goals = new GoalGraph(config.goals).all();
  else {
    if (typeof config.bundle !== 'string' || !config.bundle) throw Error('Add "bundle": "goals" to ' + configPath + '. It names the folder that holds goals.json.');
    const specs = readGoals(resolve(dirname(configPath), config.bundle, 'goals.json'), configPath);
    goals = new GoalGraph(specs.map(spec => goal(spec))).all();
  }
  return goals;
}

export async function critiqueSettings(configPath, config) {
  const goals = configuredGoals(configPath, config);
  // Worker settings cross a thread boundary for JavaScript catalogs. Functions
  // on measures stay in the engine while the data goes into worker requests.
  const direction = JSON.parse(JSON.stringify(config.direction ?? []));
  const inherited = new Set(direction.map(({goal})=>goal.id));
  const local = goals.filter(g => config.localGoalIds ? config.localGoalIds.includes(g.id) : !inherited.has(g.id));
  const applicable = config.job === undefined ? local : local.flatMap(g => {
    const selected = engine.explainCriteria(g,config.job).filter(entry => entry.included);
    if (Object.keys(g.acceptance).length && !selected.length) return [];
    return [{...g,acceptance:Object.fromEntries(selected.map(entry => [entry.id.slice(g.id.length+1),entry.statement]))}];
  });
  const eligible = applicable.filter(g => g.critique).sort((a, b) => a.id.localeCompare(b.id, 'en'));
  if (!eligible.length) throw Error('Add a critique question to at least one goal, for example "critique": "Which mistake leaves a person stuck?"');
  const timeoutMs = config.agentTimeoutMs ?? 1200000;
  if (!Number.isSafeInteger(timeoutMs) || timeoutMs < 1) throw Error('Invalid agentTimeoutMs');
  const adapter = normalizeAgent(structuredClone(config.agents?.reviewer ?? {type: 'codex'}), 'reviewer');
  const signalsByGoal = new Map();
  if (config.engine) {
    for (const g of goals) {
      signalsByGoal.set(g.id, await config.engine.signals(g.id));
    }
  }
  const reviewGoals = await Promise.all(eligible.map(async ({id, statement, critique, acceptance, state}) => {
    const row = {id, statement, critique, acceptance, state};
    if (config.engine) {
      const signals = signalsByGoal.get(id);
      row.signals = {stalled: signals.stalled, drifting: signals.drift.drifting,
        overdue: signals.followUp.overdueReview, gap: signals.quantity?.gap ?? null};
    }
    return row;
  }));
  const {source, agents, loopCheck, maxRepairs, goal: firstGoal, budget, history, planInputTokenLimit} = config;
  if (history !== undefined && (typeof history !== 'string' || !history.trim())) throw Error('Expected a history directory');
  const coverageEvery = config.coverageEvery ?? 3;
  if (!Number.isSafeInteger(coverageEvery) || coverageEvery < 1) throw Error('coverageEvery must be a positive integer');
  const definitions = Object.fromEntries(goals.map(g => [g.id, hashOf(g)]));
  const goalDefinitions = JSON.parse(JSON.stringify(applicable));
  const projectDefinitions = JSON.parse(JSON.stringify(local));
  for (const g of projectDefinitions) {
    const signals = signalsByGoal.get(g.id);
    if (signals?.progress?.review || signals?.withoutRecentWork?.length) {
      g.progressReview = {windows:signals.progress.windows, withoutRecentWork:signals.withoutRecentWork};
    }
  }
  const outcome = direction.length && local.find(g=>g.id === config.outcome);
  const projectOutcome = outcome ? JSON.parse(JSON.stringify(outcome)) : undefined;
  return {config: {...profileOptions(config, eligible), verifierEnv:config.verifierEnv,verifierEnvKeys:config.verifierEnvKeys,claimPlans:config.claimPlans ?? (adapter.type !== 'command'), limits:config.limits, candidate:config.candidate, replayCases:config.replayCases, outcome:config.outcome, smokeCheck:config.smokeCheck, acceptanceReview:config.acceptanceReview, evidence:config.evidence, bundle:config.bundle, source, agents, loopCheck, maxRepairs, goal: firstGoal, budget, history, planInputTokenLimit, coverageEvery, scope: reviewScope(config.scope)}, base: dirname(configPath), eligible: reviewGoals, definitions, goalDefinitions, projectDefinitions, direction, projectOutcome, adapter, timeoutMs};
}

export const directionInstruction = 'Use inherited direction to interpret the local goals and evaluate the proposed work. Keep actions within the local goals and project files.';

export const balanceInstruction = 'Evaluate the whole project using projectGoals and any inherited direction. '
  + 'Check progressReview and reviewCoverage on goals that include them. Coverage counts investigations only. Trace repeated activity with weak results or missing choices to the rule or assumption limiting progress. Compare continuing with a different approach and specify a bounded test, success measure and next review. Missing measurements call for evidence. '
  + 'Compare feasible actions by how they improve the weakest important outcomes, unlock dependencies and preserve gains elsewhere. '
  + 'Account for missing evidence and explicit priorities. Identify the limiting goal, benefits across goals, tradeoffs and a regression check in your reasoning or verification. '
  + 'The catalog includes goals outside this job. Use only the assigned goals and applicable criteria for the claim. Only report evidence for outcomes actually checked.';

export function directionContext(settings, ids = []) {
  const fields = ['id','statement','state','serves','dependsOn','governedBy','hold','target','priority','progressReview','reviewCoverage'];
  const projectGoals = settings.projectDefinitions.map(goal => ({
    ...Object.fromEntries(fields.filter(k=>goal[k]!==undefined).map(k=>[k,goal[k]])),
    criteria:Object.keys(goal.acceptance ?? {})
  }));
  if (!settings.direction?.length) return {projectGoals};
  const goals = settings.goalDefinitions.filter(g=>ids.includes(g.id));
  const {projectOutcome} = settings;
  return {projectGoals,direction:settings.direction, goals, ...(projectOutcome && {projectOutcome})};
}

function reviewRecords(dir) {
  return readdirSync(dir).filter(file => /^\d+\.json$/.test(file)).sort().map(file => read(join(dir, file)));
}

export function criterionHistory(root, reference) {
  const parts = reference.split('#');
  if (parts.length !== 2 || parts.some(p => !p)) throw Error('Expected GOAL#CRITERION');
  const [goalId, entryId] = parts;
  const entries = reviewRecords(join(root, 'reviews')).filter(r => r.goalId === goalId && Object.hasOwn(r.criteria ?? {}, entryId))
    .map(r => ({sequence: r.sequence, at: r.at, revision: r.revision, scope:r.scope ?? {}, criterion: r.acceptance[entryId], ...r.criteria[entryId]}));
  return {reference, latest: entries.at(-1) ?? null, entries};
}

function goalIndex(goals, prior, files, snapshots, scope, directionHash) {
  const changes = new Map();
  const latest = new Map(prior.map(review => [review.goalId, review]));
  const scopeHash = hashOf(scope);
  const lastInScope = new Map(prior.filter(r => hashOf(r.scope ?? {}) === scopeHash).map(r => [r.goalId, r]));
  return goals.map(g => {
    const definition = hashOf([g.statement, g.critique, g.acceptance, ...(directionHash ? [directionHash] : [])]);
    const row = {id: g.id, statement: g.statement, critique: g.critique, definition, state: g.state, lastReview: null};
    const last = latest.get(g.id);
    if (last?.definition === definition) {
      row.lastReview = digest(last);
    }
    const baseline = lastInScope.get(g.id);
    if (baseline?.definition === definition && row.lastReview) {
      const previous = join(snapshots, baseline.revision + '.json');
      if (/^[a-f0-9]{64}$/.test(baseline.revision) && existsSync(previous)) {
        if (!changes.has(baseline.revision)) {
          const before = read(previous);
          const paths = [...new Set([...Object.keys(before), ...Object.keys(files)])].filter(p => files[p] !== before[p]).sort();
          changes.set(baseline.revision, {count: paths.length, paths: paths.slice(0, 50)});
        }
        row.lastReview.comparedRevision = baseline.revision;
        row.lastReview.snapshotChanges = changes.get(baseline.revision);
      }
    }
    if (g.signals) row.signals = g.signals;
    return row;
  });
}

function digest(review) {
  return {sequence: review.sequence, at: review.at, revision: review.revision, scope:review.scope ?? {}, summary: review.summary, gap: review.gap, nextStep: review.nextStep};
}

async function ask(session, name, kind, data, fields, instruction) {
  const {run, workspace, revision, adapter, timeoutMs} = session;
  const dir = join(run, name);
  mkdirSync(dir);
  const responsePath = join(dir, 'response.json');
  if (session.desktop === false) instruction += ' Desktop launches are disabled. Inspect the supplied files and evidence.';
  const context = directionContext(session.settings, data.goal ? [data.goal.id] : data.reviews?.map(r=>r.goalId) ?? data.eligibleIds);
  context.goalCatalog = join(run,'project-goals.json');
  instruction += ' ' + balanceInstruction;
  if (context.direction) instruction += ' ' + directionInstruction;
  const body = {kind, revision, workspace, responsePath, instruction, ...data, ...context};
  const requestHash = hash(JSON.stringify(body));
  const request = {...body, requestHash};
  const schema = responseContract(requestHash, fields);
  save(join(dir, 'request.json'), request);
  save(join(dir, 'response-schema.json'), schema);
  const prompt = instruction + '\nInspect only the supplied project snapshot and registered captures. Keep it unchanged. Return JSON matching the response schema and copy requestHash verbatim.\n' + JSON.stringify(request);
  let tokens = null;
  await runAgent(adapter, request, schema, prompt, {cwd: workspace, dir, timeoutMs, onUsage: value => { tokens = value; }});
  session.stages.push({stage: name, kind, tokens});
  verify(workspace, session.files);
  const response = read(responsePath);
  // Older command reviewers return only a plan. Maintenance actions are routed below.
  if (kind === 'critique-plan' && adapter.type === 'command' && response?.plan && response.goalProposals === undefined) response.goalProposals = [];
  if (kind === 'critique-review' && adapter.type === 'command' && fields.criteria && response.criteria === undefined) {
    response.criteria = Object.fromEntries(Object.keys(data.goal.acceptance).map(id => [id, {
      demonstrated: null, unverified: 'Reviewer supplied no criterion-level assessment.', build: null, evidence: [],
    }]));
  }
  validate(schema, response);
  delete response.requestHash;
  return response;
}

async function investigate(session, index, goalById, budget, first, reviewsDir, history) {
  const reviews = [];
  const seen = new Set();
  let automatic = history.filter(review => review.mode !== 'manual').length;
  while (reviews.length < budget && seen.size < index.length) {
    const turn = reviews.length + 1;
    const remaining = index.filter(row => !seen.has(row.id));
    let choice, mode;
    if (first && turn === 1) {
      mode = 'manual';
      choice = {goalId: first, reason: 'Assigned for this review.', inspect: goalById.get(first).critique};
    } else if (session.adapter.type !== 'codex' && (automatic + 1) % session.coverageEvery === 0) {
      mode = 'coverage';
      const oldest = remaining.reduce((a, b) => (a.lastReview?.sequence ?? 0) <= (b.lastReview?.sequence ?? 0) ? a : b);
      choice = {goalId: oldest.id, reason: 'Least recently reviewed eligible goal.', inspect: oldest.critique};
    } else {
      mode = 'model';
      const eligibleIds = remaining.map(row => row.id);
      const coverage = (automatic + 1) % session.coverageEvery === 0
        ? ' Compare the least recently examined goals explicitly. Explain if another action better protects the weakest outcome.' : '';
      choice = await ask(session, turn + '-select', 'critique-select', {index, eligibleIds},
        selection(eligibleIds), 'Choose the eligible investigation most likely to improve the project across goals. Explain why now and what evidence to inspect.' + coverage);
    }
    const g = goalById.get(choice.goalId);
    const focus = {...(session.item && {queueItem:session.item}), id: g.id, statement: g.statement, critique: g.critique, acceptance: g.acceptance};
    const priorCriteria = Object.fromEntries(Object.entries(g.acceptance).flatMap(([id, statement]) => {
      const byScope = new Map();
      for (const review of history) {
        if (review.goalId !== g.id || !Object.hasOwn(review.criteria ?? {}, id)) continue;
        if (review.direction !== session.directionHash) continue;
        if (review.acceptance[id] !== statement) { byScope.clear(); continue; }
        const key = hashOf(review.scope ?? {});
        byScope.delete(key);
        byScope.set(key, {revision: review.revision, scope: review.scope ?? {}, ...review.criteria[id]});
      }
      const records = [...byScope.values()];
      return records.length ? [[id, {...records.pop(), otherScopes: records}]] : [];
    }));
    const measurements = session.config.measurements.filter(spec => spec.goal === g.id).map(spec => measureSnapshot(spec, session));
    const fields = {...criterionFields(g.acceptance,session.config.claimPlans)};
    const context = {};
    let guidance = '';
    if (measurements.length) {
      context.measurements = measurements;
      guidance += 'Cite the measurement file when using a current count, and give its observation time and denominator. Report missing, stale or invalid measurements as unverified. A zero denominator means there were no eligible observations. ';
    }
    if (session.config.trackFindings) {
      context.priorFindings = previousFindings(history, g.id, session.config.findingDecisions);
      fields.priorFindingId = {type:['string','null'], enum:[null, ...context.priorFindings.map(f => f.id)]};
      fields.evidenceChange = {type:['string','null'], minLength:1};
      guidance += 'Reuse priorFindingId for the same underlying gap even if wording changes. Use null for a new finding. Respect operator decisions. Raise a decided finding again only with materially different cited evidence and explain the change in evidenceChange. Otherwise return null for gap and nextStep. ';
    }
    const captures = Object.fromEntries(Object.entries(session.captures).filter(([,c])=>c.goals.includes(g.id)));
    context.captures = captures;
    context.artifactManifest = join(session.run,'artifacts.json');
    guidance += 'Report archive acquisition and eligibility as separate assessments when the schema includes them. Record unknown when timing evidence is missing. Cite captures using the exact capture: artifactId in captures and an observation; the harness computes the digest. Cite project files using their exact source: artifactId from the manifest. ';
    const result = await ask(session, turn + '-review', 'critique-review', {goal: focus, priorCriteria, choice, index, ...context},
      fields, guidance + (session.item ? 'Investigate the assigned queueItem and its expected outcome. Trace effects on other project goals while keeping the action within the assignment. If queueItem.focus is present, investigate that suggestion first and test it against the evidence. ' : '') + 'Investigate the selected goal in the project files. Start with priorCriteria and the snapshot changes. For each acceptance entry record what the evidence demonstrates and what remains unverified. For text, cite exact excerpts by relative path. For inspected captures, include a timestamp in the observation for video. Claim only what you could inspect. Use null for an unknown build or absent demonstration. Name a build only when the evidence identifies it. Describe the material gap and a concrete next step, or use null for both if no material gap was found. Summarize the finding in one sentence. Set readyToPlan only when further eligible investigations are unlikely to change the plan.');
    if ((result.gap === null) !== (result.nextStep === null)) throw Error('A material gap needs a next step');
    resolveCitations(result,artifacts(session.files,captures),
      citation=>matchesReviewSnapshot(citation,session.files,captures,session.workspace));
    const criteria = Object.values(result.criteria ?? {});
    if (criteria.some(c => (!c.demonstrated && !c.unverified) || ((c.demonstrated || c.build) && !c.evidence.length))) throw Error('A criterion needs cited evidence for demonstrated behavior or an unverified question');
    const row = index.find(item => item.id === g.id);
    const sequence = history.length + turn;
    if (session.config.trackFindings && result.gap) {
      const prior = context.priorFindings.find(f => f.id === result.priorFindingId);
      if (prior?.decision) {
        const changed = result.evidence.some(c => !prior.evidence.some(p =>
          p.path === c.path && p.quote === c.quote && p.sha256 === c.sha256));
        if (!changed || !result.evidenceChange) throw Error('Raising a decided finding requires changed cited evidence and an explanation');
      }
      result.findingId = result.priorFindingId ?? 'finding-' + sequence;
      result.decision = prior?.decision ?? null;
    }
    const review = {...(measurements.length ? {measurements} : {}), ...choice, mode, sequence, at: new Date().toISOString(), revision: session.revision,
      eligibleIds: mode === 'manual' ? [first] : remaining.map(row => row.id),
      scope:session.scope, definition: row.definition, ...(session.directionHash && {direction:session.directionHash}),
      critique: g.critique, acceptance: g.acceptance, ...result};
    save(join(reviewsDir, String(sequence).padStart(12, '0') + '.json'), review);
    row.lastReview = digest(review);
    reviews.push(review);
    seen.add(g.id);
    if (mode !== 'manual') automatic++;
    if (result.readyToPlan) break;
  }
  return reviews;
}

export async function reviewProfile(name, directory = process.cwd(), job = process.env.MNMX_JOB_ID) {
  if (job) {
    const {observeJob} = await import('./jobs.mjs');
    return observeJob(directory,job,name,()=>reviewProfile(name,directory,null));
  }
  if (typeof name !== 'string' || !/^[a-zA-Z0-9][a-zA-Z0-9_-]*$/.test(name)) throw Error('Expected a profile name containing letters, digits, underscores or hyphens');
  const base = join(directory, 'mnmx', 'profiles', name);
  const paths = [base + '.json', base + '.mjs'].filter(existsSync);
  if (paths.length !== 1) throw Error('Expected one review profile at ' + base + '.json or .mjs');
  const settings = await loadCritique(realpathSync(paths[0]));
  try {
    return (await runCritique(settings, {project: settings.config.source ? undefined : directory})).output;
  } catch (error) {
    if (error.message.startsWith('Process failed:')) error.message += '\nRetry with mnmx-harness review --profile ' + name;
    throw error;
  }
}

export async function critique(configFile, options = {}) {
  const settings = await loadCritique(existing(configFile, 'settings file'));
  try {
    return (await runCritique(settings, options)).output;
  } catch (error) {
    if (error.message.startsWith('Process failed:')) error.message += '\nRetry the critique command with the same config and options.';
    throw error;
  }
}

function reviewUsage(stages) {
  const total = {inputTokens:0, cachedInputTokens:0, outputTokens:0};
  for (const {tokens} of stages) {
    if (!tokens) return {stages, total:null};
    for (const key of Object.keys(total)) total[key] += tokens[key];
  }
  return {stages, total};
}

export async function runCritique(settings, {goal: first = settings.config.goal, budget = settings.config.budget ?? 3, project: projectOption, history: historyOption, item, historyProject, desktop, planInputTokenLimit = settings.config.planInputTokenLimit}, decideGoalChanges = false) {
  if (!Number.isSafeInteger(budget) || budget < 1) throw Error('Review budget must be a positive integer');
  if (planInputTokenLimit !== undefined) {
    if (!Number.isSafeInteger(planInputTokenLimit) || planInputTokenLimit < 0) throw Error('planInputTokenLimit must be a nonnegative integer');
    if (decideGoalChanges || item) throw Error('planInputTokenLimit applies only to standalone critiques and recurring review profiles');
  }
  const {config, base, eligible, adapter, timeoutMs} = settings;
  const goalById = new Map(eligible.map(g => [g.id, g]));
  if (first !== undefined && !goalById.has(first)) throw Error('Goal has no critique question or does not exist: ' + first);
  if (!projectOption && !config.source) throw Error('Supply --project DIRECTORY or set source in the config');
  const project = existing(projectOption ?? resolve(base, config.source), 'project folder');
  if (!statSync(project).isDirectory()) throw Error('Expected project directory');
  const historyRoot = resolve(historyOption ?? (config.history ? resolve(base, config.history) : join(project, '.mnmx', 'critiques')));
  mkdirSync(historyRoot, {recursive: true});
  const root = realpathSync(historyRoot);
  if (project === root || project.startsWith(root + sep)) throw Error('Use a dedicated critique history directory');
  if (root === join(project, '.mnmx', 'critiques')) ignoreFolder(root);
  const release = lock(root);
  let workspace,run;
  try {
    const identity = join(root, 'project.json');
    if (!existsSync(identity)) save(identity, {project:historyProject ?? project});
    if (read(identity).project !== (historyProject ?? project)) throw Error('Critique history belongs to a different project');
    const reviewsDir = join(root, 'reviews');
    mkdirSync(reviewsDir, {recursive: true});
    const history = reviewRecords(reviewsDir);
    // Bundle-only projects also have review history. Include goals outside
    // the job. Older reviews establish selection but not what was offered.
    const asOf = new Date().toISOString();
    const recent = history.filter(r => Date.parse(r.at) > Date.parse(asOf) - 30 * 86400000);
    settings = {...settings, projectDefinitions:settings.projectDefinitions.map(g => {
      if (g.state !== 'active' || !g.critique || recent.length < 4) return g;
      const coverage = engine.reviewProgress({asOf, attempts:recent.map(r => ({
        id:String(r.sequence), at:r.at, available:r.eligibleIds?.includes(g.id), change:Number(r.goalId === g.id),
      }))});
      return coverage.review ? {...g, reviewCoverage:coverage.windows} : g;
    })};
    for (const id of Object.keys(config.findingDecisions)) {
      if (!history.some(r => r.findingId === id)) throw Error('Unknown finding in this history: ' + id);
    }
    if (config.dailyAttemptLimit !== undefined && (item || decideGoalChanges)) throw Error('dailyAttemptLimit applies to standalone reviews');
    run = mkdtempSync(join(root, 'run-'));
    workspace = realpathSync(mkdtempSync(join(tmpdir(), 'mnmx-critique-project-')));
    // Keep whole-project edit detection for implementation loops that review a subset.
    const baseline = (decideGoalChanges || item) && Object.keys(config.scope).length
      ? projectManifest(project, root, config.scope.include) : null;
    const {revision, files} = snapshotProject(project, workspace, root, config.scope);
    const snapshots = join(root, 'snapshots');
    mkdirSync(snapshots, {recursive: true});
    const snapshot = join(snapshots, revision + '.json');
    if (!existsSync(snapshot)) save(snapshot, files);
    const directionHash = settings.direction?.length ? hashOf(settings.direction) : undefined;
    const index = goalIndex(eligible, history, files, snapshots, config.scope, directionHash);
    const session = {config, settings, directionHash, checkedAt:new Date().toISOString(), stages: [], item, desktop, scope: config.scope, coverageEvery: config.coverageEvery, run, workspace, revision, files, adapter, timeoutMs};
    session.captures = {};
    for (const name of readdirSync(root).filter(n=>n.startsWith('run-'))) {
      const delivered = join(root,name,'capture-delivery.json');
      if (!existsSync(delivered)) continue;
      const capture = read(delivered);
      if (capture.scope !== hashOf(config.scope)) continue;
      if (hash(readFileSync(capture.path)) !== capture.sha256) throw Error('Delivered capture changed: '+capture.id);
      session.captures[capture.id] = capture;
    }
    save(join(run,'project-goals.json'),settings.projectDefinitions);
    save(join(run,'artifacts.json'),artifacts(files));
    save(join(run, 'index.json'), index);
    let nextEligibleAt;
    if (config.dailyAttemptLimit !== undefined) {
      const reservation = reserveDailyAttempt(root, config.dailyAttemptLimit, run);
      nextEligibleAt = reservation.nextEligibleAt;
      if (reservation.status === 'skipped') {
        const output = {...reservation, run};
        save(join(run,'receipt.json'),{status:reservation.status,usage:usageSummary([]),independentTest:'unknown'});
        save(join(run, 'review.json'), output);
        return {output, files, history:root, explicitPaths:config.scope.include};
      }
    }
    const reviews = await investigate(session, index, goalById, budget, first, reviewsDir, history);
    const goalIds = reviews.map(r => r.goalId);
    const usage = reviewUsage(session.stages);
    if (planInputTokenLimit !== undefined && (!usage.total || usage.total.inputTokens >= planInputTokenLimit)) {
      const reason = usage.total ? 'input-token-limit' : 'usage-unavailable';
      const output = {nextEligibleAt,revision, reviewedGoals:goalIds, synthesis:'deferred', reason, planInputTokenLimit, reviews, usage, run};
      save(join(run,'receipt.json'),{status:'deferred',claims:reviews.flatMap(r=>r.assessments ?? []),evidenceFollowUps:reviews.flatMap(r=>r.evidenceFollowUps ?? []),usage:usageSummary(session.stages),independentTest:'unknown'});
      save(join(run, 'review.json'), output);
      return {output, files, history:root, explicitPaths:config.scope.include};
    }
    const captures = Object.fromEntries(Object.entries(session.captures).filter(([,c])=>c.goals.some(id=>goalIds.includes(id))));
    const catalog = artifacts(files,captures);
    const manifestPath = join(run,'artifacts.json');
    const evidenceLocation = manifestPath + ' (source files) or captures in this request (delivered captures)';
    const capturePriority = item?.capturePolicy === 'follow-up'
      ? 'This queue carries missing captures as follow-up. Prefer a concrete improvement supported by the available evidence, with a reproducible check. Keep other claims unknown and describe any fresh observation needed in the summary. Use acquire only when no independent action is supported. '
      : '';
    const requestPlan = (stage, correction) => ask(session, stage, 'critique-plan', {correction,index, reviews,captures,artifactManifest:manifestPath,...(item?.focus && {focus:item.focus}),...(item?.projectTradeoff && {projectTradeoff:item.projectTradeoff})}, synthesis(goalIds,config.claimPlans,config.claimPlans),
      (correction ? correction.error + " Reconsider the rejected plan using only registered evidence. Return the complete corrected plan. " : "") + capturePriority +
      'Name one specific contract, one claim and the evidence that can verify it before assigning implementation. ' + (config.claimPlans ? captureInstruction + ' ' : '') + 'Put suggested changes to goal definitions, acceptance criteria, priorities or relationships in goalProposals. Identify the affected goal IDs and the smallest useful revision. Defer work that depends on a revision until a later turn. In plan, list only independent implementation actions under the current goals, highest impact first. For each item cite the reviewed goals it advances, explain the rationale and tradeoffs, and describe verification. Base both lists on material gaps from this run. Carry unresolved evidence in the summary as follow-up. Treat only a non-null gap as a basis for project changes. Return empty lists when there are none.' + (config.claimPlans ? ' ' + planEvidenceInstruction(catalog,evidenceLocation) : ''));

    let result = await requestPlan('plan');
    if (config.claimPlans) {
      try {
        checkActionEvidence(result,catalog,evidenceLocation);
      } catch (error) {
        if (!(error instanceof UnknownPlanArtifact)) throw error;
        result = await requestPlan('plan-correction',{error:error.message, rejected:result});
        checkActionEvidence(result,catalog,evidenceLocation);
      }
    }
    const gaps = new Set(reviews.filter(r => r.gap !== null).map(r => r.goalId));
    const steps = [...result.plan, ...result.goalProposals];
    const evidenceFollowUps = reviews.flatMap(r=>r.evidenceFollowUps ?? []);
    const deferredCapture = result.acquire && (item?.capturePolicy === 'follow-up' ||
      (!gaps.size && requiresEvidenceFollowUp(reviews)));
    if (result.acquire && steps.length && item?.capturePolicy !== 'follow-up') throw Error('Acquire evidence before dispatching actions');
    if (deferredCapture) {
      evidenceFollowUps.push({subject:result.acquire.source, reason:'Evidence remains unverified', acquire:result.acquire});
    } else if (result.acquire) {
      const pending = {stage:'plan'};
      planCapture(pending,result.acquire);
      if (pending.captureRequest) save(join(run,'capture-request.json'),{request:pending.captureRequest,goals:goalIds,scope:hashOf(config.scope)});
      const output = {nextEligibleAt,revision,reviewedGoals:goalIds,summary:result.summary,plan:[],goalProposals:[],run,...pending,usage:reviewUsage(session.stages)};
      output.receipt = {status:pending.status,claims:reviews.flatMap(r=>r.assessments ?? []),evidenceFollowUps,usage:usageSummary(session.stages),independentTest:'unknown'};
      save(join(run,'receipt.json'),output.receipt);
      save(join(run,'plan.json'),output);
      return {output,files:baseline ?? files,history:root,explicitPaths:config.scope.include};
    }
    if ((!deferredCapture || steps.length) && (Boolean(gaps.size) !== Boolean(steps.length) || steps.some(step => !step.goals.some(id => gaps.has(id))))) {
      throw Error('Plan actions must address reviewed material gaps');
    }
    const plan = [];
    const goalProposals = [...result.goalProposals];
    const maintenanceId = maintainProjectGoals().id;
    if (config.trackFindings) {
      for (const step of steps) step.findingIds = reviews.filter(r => r.findingId && step.goals.includes(r.goalId)).map(r => r.findingId);
    }
    for (const step of result.plan) {
      if (step.goals.includes(maintenanceId)) goalProposals.push(step);
      else plan.push(step);
    }
    const output = {...(nextEligibleAt && {nextEligibleAt}),revision, reviewedGoals: goalIds, summary: result.summary, plan, goalProposals, run};
    if (config.trackFindings) output.findings = reviews.filter(r => r.findingId).map(r => ({
      id:r.findingId, goal:r.goalId, gap:r.gap, decision:r.decision, evidenceChange:r.evidenceChange,
    }));
    if (config.measurements.length) output.measurements = reviews.flatMap(r => (r.measurements ?? []).map(m => ({goal:r.goalId, ...m})));
    if (decideGoalChanges && goalById.get(maintenanceId)?.state === 'active' && goalProposals.length) {
      const decision = await ask(session, 'goal-decision', 'critique-goal-decision', {goalProposals, reviews, plan},
        goalDecision(goalProposals),
        'Decide whether one proposed goal revision is worth implementing this turn. Compare it with the existing commitments, cited evidence, and independent implementation work. Prefer stable goals. Accept only a specific change that would materially improve a decision and warrants the turn. Implementation failures or wording preferences alone are insufficient. Return its zero-based proposalIndex and the exact goal IDs to add, revise or remove, including any dependent definitions that need edits. To defer all proposals, return null and an empty list. Record the reason.');
      if ((decision.proposalIndex === null) !== (decision.affectedGoalIds.length === 0)) throw Error('An accepted proposal must name affected goal IDs and a deferral must name none');
      output.goalDecision = decision;
    }
    output.usage = reviewUsage(session.stages);
    output.receipt = {evidenceFollowUps,claims:[...reviews.flatMap(r=>r.assessments ?? []),...Object.values(captures).map(c=>({claim:'Acquired '+c.request.source,status:'passed',artifactId:c.id}))],usage:usageSummary(session.stages),independentTest:'unknown',artifacts:join(run,'artifacts.json')};
    save(join(run,'receipt.json'),output.receipt);
    save(join(run, 'plan.json'), output);
    return {output, files:baseline ?? files, history: root, explicitPaths:config.scope.include};
  } catch (error) {
    if (run) {
      error.critiqueRun = run;
      if (!existsSync(join(run,'receipt.json'))) save(join(run,'receipt.json'),{status:'blocked',reason:error.message,usage:recordedUsage(run),independentTest:'unknown'});
    }
    throw error;
  } finally {
    try { if (workspace) rmSync(workspace, {recursive: true, force: true}); }
    finally { release(); }
  }
}
