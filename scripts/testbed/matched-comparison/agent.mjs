import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, sep } from 'node:path';
import { execute } from '../../../packages/harness/src/process.mjs';
import { loadGoals, responseSchema, validateResponse } from '../../../packages/harness/src/contracts.mjs';

export async function dispatch(request, file, options) {
  const dir = dirname(file);
  const cwd = dirname(request.workspace);
  const review = request.kind === 'review';
  const goals = loadGoals(request.bundle).specs;
  const schemaPath = join(dir, 'agent-schema.json');
  const replyPath = join(dir, 'agent-reply.json');
  const diagnostic = row => ({
    id: row.id,
    goalId: row.goalId,
    entryId: row.entryId,
    status: row.status,
    // Drop absolute path backtraces and retain assertion diagnostics.
    detail: row.detail.split(/\n\s+at /)[0],
  });
  const information = review ? { visibleResults: request.results.map(diagnostic) }
    : request.kind === 'repair' ? {
      failedChecks: request.feedback.failed.map(item => diagnostic(item.observed)),
      reviewFindings: request.feedback.reviewFindings,
      reviewSummary: request.feedback.reviewSummary,
    } : {};
  const role = review
    ? ' independently review artifact against the requirements and visible results. Run targeted checks if useful. Leave the artifact unchanged. A failing verdict requires actionable findings grounded in the exact acceptance quotes from goals.json. Return pass with no findings when there are none.'
    : request.kind === 'repair'
      ? ' repair the artifact directory using the requirements and supplied diagnostics. Fix underlying causes and preserve earlier passing behavior.'
      : ' implement the artifact directory from the requirements.';
  if (request.bundle.split(sep).at(-1) !== 'requirements' || request.workspace.split(sep).at(-1) !== 'artifact') {
    throw Error('Expected standard requirements and artifact workspace names');
  }
  const prompt = `In this fresh session,${role}
Read requirements/README.md and requirements/goals.json in the current directory. Keep your file reads within requirements and artifact. Use no network, original implementation, other runs or evaluator files. Do not change requirements.
Return JSON conforming to the supplied schema with requestHash ${request.requestHash}.
${JSON.stringify(information, null, 2)}
`;
  writeFileSync(schemaPath, JSON.stringify(responseSchema(request.kind, { requestHash: request.requestHash })));
  writeFileSync(join(dir, 'agent-prompt.txt'), prompt);
  const command = [
    options.executable, 'exec', '--ignore-user-config', '--ephemeral', '--skip-git-repo-check',
    '--model', review ? options.reviewer : options.builder, '--sandbox', review ? 'read-only' : 'workspace-write',
    '--cd', cwd, '--json', '-c', 'approval_policy="never"',
    '-c', `model_reasoning_effort="${options.effort}"`,
    '--output-schema', schemaPath, '--output-last-message', replyPath, '-',
  ];
  const events = await execute(command, { cwd, dir, timeoutMs: options.agentTimeoutMs, input: prompt });
  const response = JSON.parse(readFileSync(replyPath, 'utf8'));
  validateResponse(request, response, goals);
  const threads = [];
  const usage = [];
  for (const line of events.trim().split('\n')) {
    let event;
    try { event = JSON.parse(line); } catch { continue; }
    if (event.type === 'thread.started') threads.push(event.thread_id);
    if (event.type === 'turn.completed' && event.usage) usage.push(event.usage);
  }
  writeFileSync(join(dir, 'provider.json'), JSON.stringify({ model: review ? options.reviewer : options.builder, threads, usage }, null, 2));
  writeFileSync(request.responsePath, JSON.stringify(response, null, 2));
  return response;
}

if (process.argv[2] === 'adapter') {
  const file = process.argv[3];
  const options = JSON.parse(readFileSync(process.argv[4], 'utf8'));
  // Keep outer adapter invocation logs separate from its provider invocation.
  const request = JSON.parse(readFileSync(file, 'utf8'));
  const providerDir = join(dirname(file), 'provider');
  const { mkdirSync } = await import('node:fs');
  mkdirSync(providerDir);
  await dispatch(request, join(providerDir, 'request.json'), options);
}
