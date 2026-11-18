import { cpSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { performance } from 'node:perf_hooks';
import { run as runHarness } from '../../../packages/harness/src/harness.mjs';
import { hash, manifest, verify } from '../../../packages/harness/src/storage.mjs';
import { argv, execute } from '../../../packages/harness/src/process.mjs';
import { loadGoals, normalize, validateCases, validateResults } from '../../../packages/harness/src/contracts.mjs';
import { dispatch } from './agent.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const read = file => JSON.parse(readFileSync(file, 'utf8'));
const save = (file, data) => writeFileSync(file, JSON.stringify(data, null, 2) + '\n');
function inside(parent, child) {
  const path = relative(parent, child);
  return path !== '..' && !path.startsWith('..' + sep);
}
function subdir(parent, name) {
  const dir = join(parent, String(name));
  mkdirSync(dir);
  return dir;
}

async function simpleAgent(attemptDir, kind, attempt, bundle, source, payload, options) {
  const dir = subdir(attemptDir, kind === 'review' ? 'review' : 'build');
  const workspace = subdir(dir, 'workspace');
  const requirements = join(workspace, 'requirements');
  const artifact = join(workspace, 'artifact');
  cpSync(bundle, requirements, { recursive: true });
  if (source) cpSync(source, artifact, { recursive: true });
  else mkdirSync(artifact);
  const request = {
    version: 1, kind, attempt, workspace: artifact, bundle: requirements,
    responsePath: join(dir, 'response.json'), ...payload,
  };
  request.requestHash = hash(JSON.stringify(request));
  const file = join(dir, 'request.json');
  save(file, request);
  const requirementsIdentity = manifest(requirements);
  const candidateIdentity = kind === 'review' ? manifest(artifact) : null;
  const response = await dispatch(request, file, options);
  verify(requirements, requirementsIdentity);
  if (candidateIdentity) verify(artifact, candidateIdentity);
  return { response, artifact };
}

async function runChecks(suites, root, resultsDir, source, timeoutMs) {
  const rows = [];
  for (const suite of suites) {
    const dir = subdir(resultsDir, suite.id);
    const candidate = join(dir, 'candidate');
    const identity = manifest(source);
    cpSync(source, candidate, { recursive: true });
    const output = await execute(
      argv(suite.command, { checks: root, node: process.execPath, candidate }),
      { cwd: dir, dir, timeoutMs },
    );
    verify(candidate, identity);
    const results = JSON.parse(output);
    validateResults(read(join(root, suite.cases)), results);
    if (results.some(row => row.status === 'infrastructure')) throw Error('Check infrastructure failure: ' + suite.id);
    save(join(dir, 'results.json'), results);
    rows.push(...results);
  }
  return rows;
}

async function simple(config, output, options) {
  mkdirSync(output);
  const attemptsRoot = subdir(output, 'attempts');
  const cases = config.checks.visible.flatMap(suite => read(join(config.checks.root, suite.cases)));
  const attempts = [];
  for (let attempt = 0; attempt <= config.maxRepairs; attempt++) {
    const dir = subdir(attemptsRoot, attempt);
    const prior = attempts.at(-1);
    const feedback = prior ? { feedback: {
      failed: cases.filter(item => prior.visible.find(row => row.id === item.id).status !== 'pass')
        .map(item => ({ ...item, observed: prior.visible.find(row => row.id === item.id) })),
      reviewFindings: prior.review.findings,
      reviewSummary: prior.review.summary,
    } } : {};
    const build = await simpleAgent(dir, prior ? 'repair' : 'build', attempt, config.bundle, prior?.candidate, feedback, options);
    const candidate = join(dir, 'candidate');
    cpSync(build.artifact, candidate, { recursive: true });
    const visible = await runChecks(config.checks.visible, config.checks.root, subdir(dir, 'visible'), candidate, config.checkTimeoutMs);
    const { response: review } = await simpleAgent(dir, 'review', attempt, config.bundle, candidate, { results: visible }, options);
    const passed = visible.every(row => row.status === 'pass') && review.verdict === 'pass';
    const record = { attempt, candidate, visible, review, passed };
    save(join(dir, 'result.json'), record);
    attempts.push(record);
    if (passed) break;
  }
  return attempts;
}

function addUsage(records, rates) {
  const tokenKeys = ['input_tokens', 'cached_input_tokens', 'cache_write_input_tokens', 'output_tokens'];
  const tokens = Object.fromEntries(tokenKeys.map(key => [key, 0]));
  const complete = records.every(record => record.threads.length && record.usage.length && record.usage.every(
    usage => ['input_tokens', 'cached_input_tokens', 'output_tokens'].every(key => Number.isSafeInteger(usage[key]) && usage[key] >= 0)
      && (usage.cache_write_input_tokens === undefined || Number.isSafeInteger(usage.cache_write_input_tokens) && usage.cache_write_input_tokens >= 0)
      && usage.cached_input_tokens + (usage.cache_write_input_tokens ?? 0) <= usage.input_tokens,
  ));
  if (!complete) return { tokens: null, estimatedUsd: null };
  let estimatedUsd = rates ? 0 : null;
  for (const record of records) {
    const price = rates?.[record.model];
    for (const usage of record.usage) {
      for (const key of tokenKeys) tokens[key] += usage[key] ?? 0;
      if (estimatedUsd !== null) {
        const cacheWrite = usage.cache_write_input_tokens ?? 0;
        const uncached = usage.input_tokens - usage.cached_input_tokens - cacheWrite;
        estimatedUsd += (uncached * price.input + usage.cached_input_tokens * price.cachedInput
          + cacheWrite * price.cacheWriteInput + usage.output_tokens * price.output) / 1_000_000;
      }
    }
  }
  return { tokens, estimatedUsd };
}

async function compare(specFile, output) {
  const spec = read(specFile);
  const base = dirname(specFile);
  const sourceConfig = read(resolve(base, spec.harnessConfig));
  const configBase = dirname(resolve(base, spec.harnessConfig));
  const options = {
    executable: 'codex', effort: 'low', builder: 'gpt-6.2-sol', reviewer: 'gpt-6.2-sol',
    agentTimeoutMs: 180000, ...spec.provider,
  };
  if (!['low', 'medium', 'high', 'xhigh'].includes(options.effort)) throw Error('Invalid reasoning effort');
  const rates = spec.pricesUsdPerMillion;
  if (rates) for (const model of [options.builder, options.reviewer]) {
    if (!['input', 'cachedInput', 'cacheWriteInput', 'output'].every(key => Number.isFinite(rates[model]?.[key]) && rates[model][key] >= 0)) {
      throw Error('Pricing requires nonnegative per-million rates for every token type and model');
    }
  }
  const order = spec.order ?? ['simple', 'agrestic'];
  if (order.length !== 2 || new Set(order).size !== 2 || !order.every(arm => ['simple','agrestic'].includes(arm))) throw Error('Invalid arm order');
  if (!spec.evaluator?.author || !spec.evaluator?.reference) throw Error('Evaluator author and independent reference required');
  const evaluatorRoot = realpathSync(resolve(base, spec.evaluator.root));
  const reference = realpathSync(resolve(base, spec.evaluator.reference));
  const evaluator = spec.evaluator.suites;
  if (!Array.isArray(evaluator) || evaluator.length === 0) throw Error('At least one fresh evaluator suite required');
  const auditIdentity = manifest(evaluatorRoot);
  const refIdentity = manifest(reference);
  const bundle = realpathSync(resolve(configBase, sourceConfig.bundle));
  const checks = realpathSync(resolve(configBase, sourceConfig.checks.root));
  const inputs = [bundle, checks, evaluatorRoot, reference];
  if (inputs.some((path, i) => inputs.some((other, j) => i !== j && inside(path, other)))) {
    throw Error('Requirements, visible checks, evaluator and reference must be disjoint directories');
  }
  output = join(realpathSync(dirname(output)), relative(dirname(output), output));
  if (inputs.some(input => inside(input, output) || inside(output, input))) throw Error('Output must be separate from inputs');
  mkdirSync(output);
  const work = subdir(output, 'live-inputs');
  const visibleRoot = subdir(work, 'visible');
  for (const file of spec.visibleFiles) {
    const source = realpathSync(resolve(checks, file));
    const dest = resolve(visibleRoot, file);
    if (!inside(checks, source) || !inside(visibleRoot, dest)) throw Error('Visible file escapes its input directory');
    mkdirSync(dirname(dest), { recursive: true });
    cpSync(source, dest);
  }
  const visibleIdentity = manifest(visibleRoot);
  const bundleIdentity = manifest(bundle);
  const ids = new Set();
  for (const suite of evaluator) {
    if (typeof suite.id !== 'string' || !/^[a-zA-Z0-9_-]+$/.test(suite.id)
      || ids.has(suite.id) || !Object.hasOwn(auditIdentity, suite.cases)) throw Error('Invalid fresh suite id or case file');
    ids.add(suite.id);
    argv(suite.command, {});
  }
  const { goals, acceptanceGoals } = loadGoals(bundle);
  const freshCases = evaluator.flatMap(suite => read(join(evaluatorRoot, suite.cases)));
  validateCases(goals, freshCases);
  validateCases(acceptanceGoals, freshCases, true);
  if (freshCases.some(item => typeof item.defectId !== 'string' || !item.defectId)) throw Error('Fresh cases need user-visible defect IDs');
  const liveIds = new Set(sourceConfig.checks.visible.flatMap(suite => read(join(visibleRoot, suite.cases)).map(item => item.id)));
  if (freshCases.some(item => liveIds.has(item.id))) throw Error('Fresh and visible case IDs overlap');

  const optionPath = join(work, 'provider.json');
  save(optionPath, options);
  const adapter = { type: 'command', command: [process.execPath, join(here, 'agent.mjs'), 'adapter', '{request}', optionPath] };
  const liveConfig = {
    version: 1, bundle, checks: { root: visibleRoot, visible: sourceConfig.checks.visible },
    agents: { builder: adapter, reviewer: adapter }, maxRepairs: spec.maxRepairs ?? 2,
    agentTimeoutMs: options.agentTimeoutMs + 1000, checkTimeoutMs: sourceConfig.checkTimeoutMs ?? 30000,
  };
  const configPath = join(work, 'harness.json');
  save(configPath, liveConfig);
  const normalized = normalize(liveConfig, work);
  save(join(output, 'protocol.json'), {
    spec, options, liveConfig, visibleIdentity, bundleIdentity, auditIdentity, refIdentity,
    harnessIdentity: manifest(resolve(here, '../../../packages/harness/src')), runnerIdentity: manifest(here), evaluatorCaseCount: freshCases.length,
  });
  const audit = subdir(output, 'audit');
  // A passing reference establishes the fresh evaluator baseline before the live arms.
  const baseline = await runChecks(evaluator, evaluatorRoot, subdir(audit, 'reference'), reference, liveConfig.checkTimeoutMs);
  if (baseline.some(row => row.status !== 'pass')) throw Error('Fresh evaluator failed on the pinned reference');
  const visibleBaseline = await runChecks(normalized.checks.visible, visibleRoot, subdir(audit, 'visible-reference'), reference, liveConfig.checkTimeoutMs);
  if (visibleBaseline.some(row => row.status !== 'pass')) throw Error('Visible evaluator failed on the pinned reference');
  const live = {};
  for (const arm of order) {
    const started = performance.now();
    const dir = join(output, arm);
    console.log('Starting', arm);
    live[arm] = arm === 'simple' ? { attempts: await simple(normalized, dir, options) } : await runHarness(configPath, dir);
    live[arm].elapsedMs = Math.round(performance.now() - started);
    verify(bundle, bundleIdentity);
    verify(visibleRoot, visibleIdentity);
    verify(evaluatorRoot, auditIdentity);
    verify(reference, refIdentity);
  }

  const arms = {};
  for (const arm of order) {
    const dir = subdir(audit, arm);
    const attempts = [];
    const records = [];
    for (const result of live[arm].attempts) {
      const { attempt, candidate, passed } = result;
      const rows = await runChecks(evaluator, evaluatorRoot, subdir(dir, attempt), candidate, liveConfig.checkTimeoutMs);
      const userDefects = [...new Set(rows.filter(row => row.status !== 'pass').map(row => freshCases.find(item => item.id === row.id).defectId))];
      attempts.push({ attempt, liveAccepted: passed, freshPassed: userDefects.length === 0, success: passed && userDefects.length === 0, userDefects, rows });
      for (const phase of ['build', 'review']) {
        const base = join(output, arm, 'attempts', String(attempt), phase);
        records.push(read(join(base, ...(arm === 'agrestic' ? ['execution-0000', 'provider'] : []), 'provider.json')));
      }
    }
    const first = attempts[0];
    const last = attempts.at(-1);
    const spend = addUsage(records, rates);
    arms[arm] = {
      attempts, elapsedMs: live[arm].elapsedMs, firstPassSuccess: first.success,
      finalSuccess: last.success, repairedSuccess: !first.success && last.success && attempts.length > 1,
      firstPassDefects: first.userDefects.length, finalDefects: last.userDefects.length,
      ...spend, estimatedUsdPerSuccess: last.success ? spend.estimatedUsd : null, provider: records,
    };
  }
  verify(evaluatorRoot, auditIdentity);
  verify(reference, refIdentity);
  save(join(output, 'report.json'), { arms });
}
if (process.argv.length !== 4) throw Error('Usage: node run.mjs SPEC.json NEW_OUTPUT_DIRECTORY');
await compare(realpathSync(process.argv[2]), resolve(process.argv[3]));
