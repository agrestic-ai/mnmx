import {loopRetries} from './recovery.mjs';
import {loopReceipt,recheckHistory,recordedUsage,verifierEnvironment,verifierReceipt} from './review-evidence.mjs';
import {paced,workload} from './pacing.mjs';
import {isDeepStrictEqual} from 'node:util';
import {hashOf} from '@mnmx/engine';
import {assignment, projectDirection, ready, verifyCandidate} from './project-verification.mjs';
import {execFileSync} from 'node:child_process';
import {channel} from 'node:diagnostics_channel';
import {appendFileSync, copyFileSync, readFileSync, readdirSync, writeFileSync, existsSync, lstatSync, mkdirSync, mkdtempSync, realpathSync, renameSync, rmSync} from 'node:fs';
import {basename, dirname, isAbsolute, join, relative, resolve, sep} from 'node:path';
import {hostname} from 'node:os';
import {randomUUID} from 'node:crypto';
import {projectQueue, projectSettings, queueGoal, repairHookGitEnv} from '@mnmx/engine/project';
import {checkSettings,normalizeAgent} from './contracts.mjs';
import {balanceInstruction, critiqueSettings, runCritique} from './critique.mjs';
import {runAgent} from './agents.mjs';
import {responseContract,validate} from './critique-contracts.mjs';
import {checkProject, implement, requireCheckProgram} from './critique-loop.mjs';
import {firstSentence, oneLine, shorten} from './plain-text.mjs';
import {argv} from './process.mjs';
import {alive, hash, read, save} from './storage.mjs';

function git(directory, ...args) {
  return execFileSync('git', ['-C', directory, ...args], {encoding:'utf8', stdio:['ignore','pipe','pipe'], maxBuffer:1 << 30}).trim();
}

// Run Git with a list of paths on standard input, so the list is not bound by the argument size limit.
// The paths stay literal: the caller passes --literal-pathspecs.
function gitPaths(directory, args, paths) {
  try {
    return execFileSync('git', ['-C', directory, ...args, '--pathspec-from-file=-', '--pathspec-file-nul'], {input:paths.map(p => p+'\0').join(''), encoding:'utf8', stdio:['pipe','pipe','pipe'], maxBuffer:1 << 30}).trim();
  } catch (error) {
    if (error.code === 'EPIPE' && error.stderr) error.message += '\n'+String(error.stderr).trim();
    throw error;
  }
}

// Git gives a hook GIT_DIR, and --git-dir with --work-tree sets both. If the project folder has a
// repository of its own, these variables would send the loop's add and commit to another one,
// often the user's own checkout. Drop them so every Git call, agent and check uses the folder's.
function useFolderRepository(directory) {
  // A hook started by git --glob-pathspecs passes these on, and the loop's own --literal-pathspecs then fails.
  for (const name of ['GIT_GLOB_PATHSPECS','GIT_NOGLOB_PATHSPECS','GIT_ICASE_PATHSPECS']) delete process.env[name];
  if (process.env.GIT_DIR === undefined && process.env.GIT_WORK_TREE === undefined) return;
  const env = {...process.env};
  delete env.GIT_DIR;
  delete env.GIT_WORK_TREE;
  try {
    execFileSync('git', ['-C',directory,'rev-parse','--show-toplevel'], {env, stdio:'ignore'});
  } catch { return; }
  delete process.env.GIT_DIR;
  delete process.env.GIT_WORK_TREE;
}

// The loop's commits carry one identity and the present time, whatever a hook sets.
function commit(work, message) {
  const env = {...process.env, GIT_AUTHOR_NAME:'mnmx', GIT_COMMITTER_NAME:'mnmx', GIT_AUTHOR_EMAIL:'loop@mnmx.invalid', GIT_COMMITTER_EMAIL:'loop@mnmx.invalid'};
  delete env.GIT_AUTHOR_DATE;
  delete env.GIT_COMMITTER_DATE;
  execFileSync('git', ['-C',work,'-c','user.name=mnmx','-c','user.email=loop@mnmx.invalid','commit','-qm',message], {env, encoding:'utf8', stdio:['ignore','pipe','pipe'], maxBuffer:1 << 30});
  return git(work, 'rev-parse', 'HEAD');
}

// The first sentence of the builder's summary tells a reader of the history more than an ID does.
function commitMessage({summary, item}) {
  const sentence = firstSentence(summary ?? '');
  const subject = shorten(sentence.replace(/\.$/,''),72);
  return [/\p{L}/u.test(subject) ? subject : 'Implement queue item '+oneLine(item.id),
    ...(subject.endsWith('...') ? [shorten(sentence,1000)] : []),
    'Queue item: '+oneLine(item.id)+'\nGoal: '+oneLine(item.goal)].join('\n\n');
}

// Save all edits since start, except ignored files, for git apply. A copy of the index leaves the real one as it is.
// Returns the nested repositories, because a patch holds only a reference to their commit.
function saveEdits(worktree, start, patch) {
  const index = patch+'.index';
  const run = (...args) => execFileSync('git',['-C',worktree,'-c','core.safecrlf=false',...args],{env:{...process.env,GIT_INDEX_FILE:index}, stdio:['ignore','pipe','pipe'], maxBuffer:1 << 30});
  try {
    copyFileSync(resolve(worktree,git(worktree,'rev-parse','--git-path','index')),index);
    run('add','--all');
    run('diff-index','--cached','--binary','--no-ext-diff','--no-textconv','--output='+patch,start);
    const rows = run('diff-index','--raw','--no-renames','--ignore-submodules=none','-z',start).toString().split('\0');
    return rows.filter((_, i) => i % 2 && /^:\d+ 160000 /.test(rows[i-1]));
  } catch (error) {
    rmSync(patch,{force:true});
    throw error;
  } finally { rmSync(index,{force:true}); }
}

// Worktrees stay below the checkout so that tools find its node_modules, and outside .git, where
// Claude Code refuses to edit. The folder ignores itself, so Git never lists or adds what is in it.
function worktreeFolder(repository) {
  let folder = repository;
  for (const name of ['.mnmx','worktrees']) {
    folder = join(folder,name);
    if (!lstatSync(folder,{throwIfNoEntry:false})) mkdirSync(folder,{recursive:true});
    if (!lstatSync(folder).isDirectory()) throw Error(folder+' is a link or a file. The loop keeps its working copies there and needs an ordinary folder. Move the link or file away and run the loop again.');
  }
  // The rename also replaces a link, so the text cannot land in a file outside the folder.
  const temporary = join(folder,'.gitignore-'+randomUUID());
  writeFileSync(temporary,'*\n',{flag:'wx'});
  renameSync(temporary,join(folder,'.gitignore'));
  // git clean -x deletes that file but keeps the worktrees, so list the folder inside .git as well.
  const exclude = resolve(repository,git(repository,'rev-parse','--git-path','info/exclude'));
  const text = existsSync(exclude) ? readFileSync(exclude,'utf8') : '';
  if (!text.split(/\r?\n/).includes('/.mnmx/worktrees/')) {
    mkdirSync(dirname(exclude),{recursive:true});
    appendFileSync(exclude,(text && !text.endsWith('\n') ? '\n' : '')+'/.mnmx/worktrees/\n');
  }
}

// Git cannot keep a branch mnmx/x beside a branch called mnmx, or MNMX on a disk that ignores case.
function branchName(project, worker) {
  const taken = git(project,'for-each-ref','--format=%(refname)','refs/heads').toLowerCase().split('\n');
  return (taken.includes('refs/heads/mnmx') ? 'mnmx-' : 'mnmx/')+worker;
}

function controlPaths(repository, settings) {
  const controls = settings.controls ?? [
    {path:settings.configPath,text:settings.configText},{path:settings.goalsPath,text:settings.goalsText},
  ];
  return controls.map(({path,text})=>{
    const file = relative(repository,path);
    if (!file || isAbsolute(file) || file === '..' || file.startsWith('..'+sep)) {
      throw Error('Loop control outside the repository: '+path);
    }
    return [file,text];
  });
}

function changedFiles(repository, from, to) {
  return new Set(git(repository,'diff','--no-renames','--name-only','-z',from,to,'--')
    .split('\0').filter(Boolean).map(file=>file.split('/').join(sep)));
}

// A script named on the command line can be committed separately from its
// registration. Compare committed files, even when a checkout has local edits.
function checkInputChanged(repository, project, before, base, spec) {
  if (before === base) return false;
  const changed = changedFiles(repository,before,base);
  const runners = spec.loopCheck ? [...spec.runners,{command:spec.loopCheck}] : spec.runners;
  return runners.some(r => {
    const cwd = resolve(project,r.cwd ?? '.');
    return argv(r.command,{workspace:project,node:process.execPath,item:spec.item.id}).some(arg =>
      changed.has(relative(repository,resolve(cwd,arg))));
  });
}

// A new check can bring its own scripts, imports and fixtures. Run it on the
// saved work joined to the registering commit, never on a stale copy of the tool.
function mergeCheckRevision(worktree, base, controls) {
  if (!git(worktree,'rev-list','-1',base,'--not','HEAD')) return false;
  try {
    git(worktree,'-c','user.name=mnmx','-c','user.email=loop@mnmx.invalid',
      'merge','--no-ff','--no-commit','--no-autostash',base);
  } catch (error) {
    // A prior configuration snapshot can conflict with today's settings.
    // Only the controls have a known resolution. Leave other files for review.
    const names = new Set(controls.map(([file])=>file.split(sep).join('/')));
    const conflicts = git(worktree,'diff','--name-only','--diff-filter=U','-z').split('\0').filter(Boolean);
    if (!conflicts.length || conflicts.some(file=>!names.has(file))) {
      const detail = conflicts.length ? 'Files in conflict: '+conflicts.join(', ') : String(error.stderr || error.message).trim();
      throw Error('Could not combine the saved work with the updated project check. Review the retained worktree before retrying. '+detail);
    }
  }
  return true;
}

// Controls can belong to an ancestor project in the same checkout.
// Walk from the candidate root so no directory or file symlink can redirect a write.
function copyControls(worktree, controls, merging = false) {
  for (const [path,content] of controls) {
    let parent = worktree;
    for (const component of path.split(sep).slice(0,-1)) {
      parent = join(parent,component);
      const entry = lstatSync(parent,{throwIfNoEntry:false});
      if (!entry) mkdirSync(parent);
      else if (!entry.isDirectory()) throw Error('Invalid worktree control directory: '+parent);
    }
    const target = join(worktree,path);
    const entry = lstatSync(target,{throwIfNoEntry:false});
    if (entry && !entry.isFile()) throw Error('Invalid worktree control file: '+path);
    writeFileSync(target,content);
  }
  git(worktree,'--literal-pathspecs','add','--force','--',...controls.map(([path])=>path));
  if (merging || git(worktree,'diff','--cached','--name-only')) {
    commit(worktree,merging ? 'Recheck saved work with the updated project check' : 'Snapshot mnmx loop configuration');
  }
}

function readControls(worktree, controls) {
  return controls.map(([path])=>{
    const file = join(worktree,path);
    if (!existsSync(file) || realpathSync(file) !== file || !lstatSync(file).isFile()) {
      throw Error('Queue controls changed during the assigned implementation: '+path);
    }
    return [path,readFileSync(file,'utf8')];
  });
}

function checkWorktree(worktree, branch, head, controls) {
  if (git(worktree,'symbolic-ref','--short','HEAD') !== branch || git(worktree,'rev-parse','HEAD') !== head ||
      git(worktree,'diff','--cached','--name-only')) throw Error('Worker changed its assigned branch, HEAD or index');
  if (!isDeepStrictEqual(controls,readControls(worktree,controls)) ||
      git(worktree,'--literal-pathspecs','diff','--name-only','HEAD','--',...controls.map(([path])=>path))) {
    throw Error('Queue controls changed during the assigned implementation');
  }
}

async function reviewItem(work, worktree, common, history, item, maxRepairs, spec, verify, previousEvidence) {
  const load = () => {
    const settings = projectSettings(work);
    return critiqueSettings(settings.configPath, {...settings.config, goals:settings.goals,
      localGoalIds:settings.lineage?.at(-1).goalIds, direction:projectDirection(settings,worktree)});
  };
  const settings = await load();
  const builder = normalizeAgent(structuredClone(settings.config.agents?.builder ?? {type:'codex'}),'builder');
  const repairs = maxRepairs ?? settings.config.maxRepairs ?? 2;
  if (!Number.isSafeInteger(repairs) || repairs < 0) throw Error('maxRepairs must be a nonnegative integer');
  const review = await runCritique(settings,{project:work, history, historyProject:common, desktop:spec.desktop, item, goal:item.goal, budget:1}, false);
  review.item = item;
  review.verify = verify;
  if (previousEvidence) review.previousFailure = {reason:previousEvidence.failure,evidence:previousEvidence};
  review.desktop = spec.desktop;
  const output = review.output;
  if (output.captureWindow) return {status:'blocked',reason:'Awaiting confirmed capture dates',captureWindow:output.captureWindow,receipt:output.receipt,critique:output.run,reviewedGoals:output.reviewedGoals};
  if (output.captureRequest) return {status:'blocked',reason:'Awaiting requested capture',captureRequest:output.captureRequest,receipt:output.receipt,critique:output.run,reviewedGoals:output.reviewedGoals};
  const result = output.plan.length ? await implement(settings,builder,work,review,1,repairs,load)
    : {status:output.goalProposals.length ? 'proposed' : 'no-action', changed:[]};
  result.receipt ??= output.receipt;
  if (output.receipt?.evidenceFollowUps?.length && !result.receipt.evidenceFollowUps?.length) result.receipt.evidenceFollowUps = output.receipt.evidenceFollowUps;
  if (!output.plan.length && settings.config.loopCheck) {
    const command = argv(settings.config.loopCheck,{node:process.execPath,workspace:work});
    const env = verifierEnvironment(settings.config);
    const failure = await checkProject(command,work,output.run,settings.timeoutMs,env);
    result.receipt.independentTest = verifierReceipt(join(output.run,'check'),command,env);
    if (failure) Object.assign(result,{status:'blocked',reason:failure.reason});
  }
  if (!output.plan.length && verify && result.status !== 'blocked') {
    result.resumeStatus = result.status;
    result.evidence = await verify(output.run);
    if (result.evidence.failure) {
      review.previousFailure = {reason:result.evidence.failure,evidence:result.evidence};
      review.repairAction = {action:item.expects,goals:[item.goal],rationale:result.evidence.failure,
        verify:'Run the registered checks for '+item.id,tradeoff:null};
      return {...await implement(settings,builder,work,review,1,repairs,load),critique:output.run,
        reviewedGoals:output.reviewedGoals,goalProposals:output.goalProposals};
    }
    else if (result.evidence.remaining.length) Object.assign(result,{status:'pending',reason:'Awaiting evidence: '+result.evidence.remaining.join(', ')});
  }
  return {...result, critique:output.run, reviewedGoals:output.reviewedGoals, goalProposals:output.goalProposals};
}

// An abruptly terminated wrapper can leave its detached reviewer running.
// Reclaim early only when both the recorded owner and its local process tree have exited.
function hasUnfinishedProcess(dir) {
  if (!existsSync(dir)) return false;
  if (existsSync(join(dir,'invocation.json')) && !existsSync(join(dir,'exit.json'))) {
    if (!existsSync(join(dir,'process.json'))) return true;
    const processInfo = read(join(dir,'process.json'));
    if (processInfo.host !== hostname() || alive(processInfo.pid) ||
        (process.platform !== 'win32' && alive(-processInfo.pid))) return true;
  }
  return readdirSync(dir,{withFileTypes:true}).some(entry => entry.isDirectory() && hasUnfinishedProcess(join(dir,entry.name)));
}

async function recoverInterrupted(queue,root) {
  const {claims} = await queue.engine.read(queueGoal);
  const recovered = [];
  for (const {body,token} of claims) {
    const match = /^(run-[a-zA-Z0-9]+)-([1-9][0-9]*)$/.exec(body.worker ?? '');
    if (!match || !body.queueItem) continue;
    const run = join(root,match[1]);
    const receiptPath = join(run,'claim-'+match[2]+'.json');
    if (!existsSync(receiptPath) || !existsSync(join(run,'owner.json'))) continue;
    const owner = read(join(run,'owner.json'));
    if (owner.host !== hostname() || alive(owner.pid)) continue;
    const receipt = read(receiptPath);
    if (receipt.token !== token || !receipt.history || hasUnfinishedProcess(receipt.history)) continue;
    if (await queue.engine.release({goal:queueGoal,actor:queue.actor,scope:body.scope,token,why:'Recover interrupted loop '+body.worker})) {
      recovered.push({item:body.queueItem,worktree:receipt.worktree});
    }
  }
  return recovered;
}

function checkpointEntry(root, head) {
  if (!head || !/^[a-f0-9]{64}$/.test(head)) return null;
  const file = join(root,'pending',head+'.json');
  if (!existsSync(file)) return null;
  const entry = read(file);
  if (hashOf(entry) !== head) throw Error('Candidate checkpoint changed: '+file);
  return entry;
}

async function pendingItems(queue,root) {
  const entries = new Map();
  for (const record of await queue.engine.records(queueGoal)) {
    if (record.kind === 'land') entries.delete(record.queueItem);
    if (record.kind === 'checkpoint' && record.queueItem && record.head) {
      const entry = checkpointEntry(root,record.head);
      if (entry) entries.set(record.queueItem,entry);
    }
  }
  return entries;
}

export function projectLoop(directory, options = {}) {
  repairHookGitEnv();
  useFolderRepository(directory);
  return paced(projectSettings(directory).config.limits,() => runProjectLoop(directory,options));
}

// Compare project outcomes before claiming a parallel item. The engine still
// decides eligibility and ownership atomically if another worker wins the race.
async function preferProjectWork(queue, request, root, run, turn, timeoutMs) {
  const config = queue.settings.config;
  const reviewer = config.agents?.reviewer ?? {type:'codex'};
  if (request.mode !== 'parallel' || request.items.length < 2) return;
  const records = await queue.engine.records(queueGoal);
  const unavailable = new Set(records.filter(r=>['land','override'].includes(r.kind)).map(r=>r.queueItem));
  const view = await queue.engine.read(queueGoal);
  for (const claim of view.claims) unavailable.add(claim.body.queueItem);
  const options = request.items.filter(item=>!unavailable.has(item.id));
  if (options.length < 2) return;
  const goals = queue.settings.goals;
  const ids = goals.map(g=>g.id);
  const latest = new Map(), runs = [];
  for (const name of readdirSync(root).filter(n=>n.startsWith('run-'))) {
    const file = join(root,name,'result.json');
    const owner = join(root,name,'owner.json');
    if (!existsSync(file) || !existsSync(owner)) continue;
    const result = read(file);
    const started = read(owner).started;
    runs.push({run:name,started,turns:result.turns});
    for (const row of result.turns) {
      const id = row.item?.goal;
      if (id && !(latest.get(id)?.started > started)) latest.set(id,{started,status:row.status,
        candidate:row.candidate,observation:String(row.summary ?? row.reason ?? '').slice(0,500)});
    }
  }
  const recovery = loopRetries(runs).filter(r=>options.some(item=>item.id===r.subject))
    .map(r=>r.worktree ? {...r,worktree:basename(r.worktree)} : r);
  const fresh = options.filter(item=>!recovery.some(r=>r.subject===item.id && r.defer));
  if (fresh.length && fresh.length<options.length) {
    // Preserve claim ordering among equally eligible items and keep deferred
    // items behind fresh work even if the selector fails or times out.
    const rank = item => fresh.includes(item) ? 0 : 1;
    request.items.sort((a,b)=>rank(a)-rank(b));
    options.splice(0,options.length,...fresh);
    if (options.length===1) return {source:'recovery',item:options[0].id,reason:'Prefer work without repeated holds'};
  }
  if (reviewer.type !== 'codex') return;
  const remaining = (config.limits?.sessions ?? Infinity)-(workload().workload?.sessions ?? 0);
  if (remaining < 4) return {source:'queue order',reason:'Reserve remaining sessions for review, planning and implementation'};
  const dir = mkdtempSync(join(run,'selection-'));
  const instruction = balanceInstruction+' Inspect recovery before repeating a failed assignment. Reuse evidence and change the method or prerequisite. A new revision alone does not resolve an earlier failure. Choose one eligible item. Give a brief assessment of the evidence or uncertainty and expected effect for every goal. Explain the strongest alternative and a concrete regression check. Treat prior turns as observations, not proof of current behavior.';
  const body = {kind:'critique-select',turn,workspace:dir,responsePath:join(dir,'response.json'),instruction,
    projectGoals:goals,options,recovery,latest:Object.fromEntries(latest)};
  const input = {...body,requestHash:hash(JSON.stringify(body))};
  const text = {type:'string',minLength:1};
  const schema = responseContract(input.requestHash,{item:{type:'string',enum:options.map(i=>i.id)},
    limitingGoal:{type:'string',enum:ids},reason:text,alternative:text,regressionCheck:text,
    assessment:{type:'object',properties:Object.fromEntries(ids.map(id=>[id,text])),required:ids,additionalProperties:false}});
  save(join(dir,'request.json'),input);
  save(join(dir,'response-schema.json'),schema);
  try {
    await runAgent(normalizeAgent(structuredClone(reviewer),'reviewer'),input,schema,
      instruction+' Return the schema with requestHash unchanged.\n'+JSON.stringify(input),
      {cwd:dir,dir,timeoutMs:Math.min(timeoutMs,180000)});
    const decision = read(input.responsePath);
    validate(schema,decision);
    request.items = [...request.items].sort((a,b)=>Number(b.id===decision.item)-Number(a.id===decision.item));
    return {source:'model',dir,...decision};
  } catch (error) {
    const fallback = {source:'queue order',dir,reason:String(error.message)};
    save(join(dir,'fallback.json'),fallback);
    return fallback;
  }
}

async function runProjectLoop(directory, {turns=1, goal, focus, hostCheck, maxRepairs, budget, history}) {
  if (hostCheck !== undefined && (typeof hostCheck !== "string" || !hostCheck.trim() || hostCheck.length > 1000))
    throw Error("Describe the available host check in 1 to 1000 characters");
  if (focus !== undefined && (typeof focus !== 'string' || !focus.trim() || focus.length > 4000))
    throw Error('Give a review focus of 1 to 4000 characters');
  if (!Number.isSafeInteger(turns) || turns < 1) throw Error('turns must be a positive integer');
  if (budget !== undefined && budget !== 1) throw Error('Initialized loops review one claimed item per turn. Use --turns for more items.');
  const project = realpathSync(directory);
  const repository = realpathSync(git(project,'rev-parse','--show-toplevel'));
  const common = realpathSync(git(project,'rev-parse','--path-format=absolute','--git-common-dir'));
  const coordinator = projectQueue(project);
  const root = join(coordinator.state,'loops');
  const prefix = git(project,'rev-parse','--show-prefix');
  const initial = coordinator.settings;
  checkSettings(initial.config,'mnmx/loop.json');
  if (goal && initial.mode === 'ordered') throw Error('An ordered project queue chooses its own next item');
  if (goal && !initial.items.some(item => item.goal === goal)) throw Error('No eligible queue item for goal '+goal);
  mkdirSync(root,{recursive:true});
  const run = mkdtempSync(join(root,'run-'));
  save(join(run,'owner.json'),{pid:process.pid,host:hostname(),started:new Date().toISOString()});
  const recovered = await recoverInterrupted(coordinator,root);
  const report = {run, project, goalsFile:initial.goalsPath, status:'completed', turns:[], ...(recovered.length && {recovered})};
  for (let turn=1; turn<=turns; turn++) {
    const base = git(project,'rev-parse','HEAD');
    const queue = projectQueue(project,base);
    let shallow, badSettings; // held, so an empty queue or a retained candidate is decided as before
    try { queue.refuseShallow?.(); } catch (error) { shallow = error; }
    // A person may have edited the settings during the last turn.
    try {
      checkSettings(queue.settings.config,'mnmx/loop.json');
      requireCheckProgram(queue.settings.config,project,'mnmx/loop.json');
    } catch (error) { badSettings = error; }
    const request = queue.queue(queueGoal);
    if (goal) {
      if (request.mode === 'ordered') throw Error('An ordered project queue chooses its own next item');
      request.items = request.items.filter(item => item.goal === goal);
    }
    const pending = await pendingItems(queue,root);
    const waiting = request.items.filter(item => pending.has(item.id) && !ready(root,pending.get(item.id),assignment(queue.settings,item.id,repository)));
    if (request.mode === 'ordered' && waiting.length) request.items = request.items.slice(0,request.items.indexOf(waiting[0]));
    else request.items = request.items.filter(item => !waiting.includes(item));
    const worker = basename(run)+'-'+turn;
    const repairs = maxRepairs ?? queue.settings.config.maxRepairs ?? 2;
    const timeout = queue.settings.config.agentTimeoutMs ?? 1200000;
    if (!Number.isSafeInteger(repairs) || repairs < 0 || !Number.isSafeInteger(timeout) || timeout < 1) throw Error('Invalid loop timeout or repair limit');
    const ttlHours = Math.max(24,Math.ceil((5 + 2 * repairs) * timeout / 3600000) + 2);
    const selection = goal || shallow || badSettings ? undefined : await preferProjectWork(queue,request,root,run,turn,timeout);
    const claim = await queue.engine.claimNext({...request, worker, ttlHours});
    if (claim.status !== 'claimed') {
      if (claim.status === 'empty' && waiting.length) {
        report.queue = {status:'pending',items:waiting.map(i=>i.id)};
        report.status = 'pending';
        break;
      }
      report.queue = claim;
      if (!report.turns.length) report.status = claim.status;
      const {config, items, goals, lineage, active} = queue.settings;
      // With "items" set, a goal gets no work until an item names it.
      if (claim.status === 'empty' && config.items) report.goalsWithoutItem = goals.filter(g => active && g.state === 'active' &&
        lineage.at(-1).goalIds.includes(g.id) && ![...config.items,...items].some(item => item.goal === g.id)).map(g => g.id);
      break;
    }
    const refusal = badSettings ?? (checkpointEntry(root,claim.checkpoint) ? undefined : shallow);
    if (refusal) {
      // New agent work needs the full history, and every turn needs its settings and check. Leave no claim, branch, worktree or turn entry.
      await queue.engine.release({...request, scope:claim.scope, token:claim.token, why:(badSettings ? 'Unusable settings or check program' : 'Shallow clone')+' refused before new agent work'});
      Object.assign(report,{status:'blocked',reason:refusal.message});
      // When standard error is a terminal, the summary there gives the reason.
      if (!(process.stderr.isTTY && channel('mnmx.loop.check').hasSubscribers)) process.stderr.write(JSON.stringify({error:refusal.message})+'\n');
      break;
    }
    const branch = branchName(project,worker);
    const worktree = join(repository,'.mnmx','worktrees',worker);
    const work = join(worktree,prefix);
    const entry = {turn, item:claim.item, base, worktree, branch, ...(focus && {focus}), ...(selection && {selection})};
    // Advice travels with the review. The signed assignment and verification stay unchanged.
    const reviewAssignment = {...claim.item, ...(focus && {focus}), ...(hostCheck && {hostCheck})};
    if (selection?.source==='model' && selection.item===claim.item.id) reviewAssignment.projectTradeoff = {
      limitingGoal:selection.limitingGoal,reason:selection.reason,alternative:selection.alternative,
      regressionCheck:selection.regressionCheck};
    let completed = false, start = base;
    try {
      const spec = assignment(queue.settings,claim.item.id,repository);
      entry.assignment = spec;
      const retained = checkpointEntry(root,claim.checkpoint);
      if (retained && !ready(root,retained,spec)) {
        // The previous owner may have parked the item between our scan and acquisition.
        turn--;
        entry.status = 'deferred';
        continue;
      }
      const historyKey = history !== undefined && prefix ? JSON.stringify([prefix,claim.item.id]) : claim.item.id;
      const itemHistory = resolve(history ?? join(root,'history'),hash(historyKey));
      save(join(run,'claim-'+turn+'.json'),{...entry, history:itemHistory, scope:claim.scope, token:claim.token, expires:claim.expires});
      worktreeFolder(repository);
      git(project,'worktree','add','-b',branch,worktree,retained?.candidate ?? base);
      let redirected = true;
      try { redirected = git(worktree,'rev-parse','--absolute-git-dir') === git(project,'rev-parse','--absolute-git-dir') || realpathSync.native(git(worktree,'rev-parse','--show-toplevel')) !== realpathSync.native(worktree); } catch { /* Git does not find the new worktree. */ }
      if (redirected) {
        // Nothing is written there yet. Remove the loop's own branch and folder, never the user's files.
        try { git(project,'worktree','remove','--force',worktree); git(project,'branch','-D',branch); } catch { /* Report the real cause below. */ }
        throw Error('The environment points Git at your own checkout, so the loop stopped before changing it. Unset GIT_DIR and GIT_WORK_TREE and run the loop again. If Git then finds no repository, the project folder needs its own repository (git init), because mnmx loop cannot run in a folder that is tracked only through these variables. If the variables are not set, check core.worktree in the Git configuration.');
      }
      let parent = worktree;
      for (const component of prefix.split('/').filter(Boolean)) {
        parent = join(parent,component);
        if (!existsSync(parent)) mkdirSync(parent);
        if (!lstatSync(parent).isDirectory()) throw Error('Invalid worktree project directory: '+parent);
      }
      const controls = controlPaths(repository,queue.settings);
      const resumeVerification = retained?.resumeStatus && !retained.revalidate && isDeepStrictEqual(retained.assignment.item,spec.item) &&
        isDeepStrictEqual(retained.assignment.goals,spec.goals) && isDeepStrictEqual(retained.assignment.inherited,spec.inherited) &&
        isDeepStrictEqual(retained.assignment.reviewScope,spec.reviewScope) && spec.item.evidence?.length;
      const changedChecks = retained && (!isDeepStrictEqual(retained.assignment.runners,spec.runners) ||
        !isDeepStrictEqual(retained.assignment.loopCheck,spec.loopCheck) || checkInputChanged(repository,project,retained.base,base,spec));
      const merging = (changedChecks || retained?.refreshChecks) && mergeCheckRevision(worktree,base,controls);
      copyControls(worktree,controls,merging);
      const startControls = readControls(worktree,controls);
      start = git(work,'rev-parse','HEAD');
      const verify = spec.item.evidence?.length ? (dir,prior) => verifyCandidate(root,spec,work,dir,timeout,prior,verifierEnvironment(queue.settings.config)) : undefined;
      if (resumeVerification) {
        // A second machine can supply a missing check without the hardware
        // for earlier passes. Rerun those checks if the project files changed.
        const updated = merging ? changedFiles(worktree,retained.candidate,start) : new Set();
        for (const [file] of controls) updated.delete(file);
        const prior = updated.size ? [] : (retained.evidence?.checks ?? []).filter(c => c.status === 'passed' &&
          spec.runners.some(r => hashOf(r) === c.registration));
        const dir = join(run,'resume-'+turn);
        mkdirSync(dir);
        const legacyFailure = spec.loopCheck && await checkProject(argv(spec.loopCheck,{workspace:work,node:process.execPath}),work,dir,timeout);
        const evidence = await verify(dir,prior);
        if (legacyFailure) evidence.failure = legacyFailure.reason;
        Object.assign(entry,{changed:[],...(retained.summary && {summary:retained.summary}),critique:retained.critique,resumedFrom:retained.candidate,evidence,
          resumeStatus:retained.resumeStatus,status:evidence.remaining.length ? 'pending' : retained.resumeStatus,
          ...(!evidence.failure && evidence.remaining.length && {reason:'Awaiting evidence: '+evidence.remaining.join(', ')})});
        if (evidence.failure) {
          checkWorktree(worktree,branch,start,startControls);
          Object.assign(entry,await reviewItem(work,worktree,common,itemHistory,reviewAssignment,maxRepairs,spec,verify,evidence));
        }
      } else Object.assign(entry,await reviewItem(work,worktree,common,itemHistory,reviewAssignment,maxRepairs,spec,verify));
      if (entry.status === 'blocked') throw Error(entry.reason);
      checkWorktree(worktree,branch,start,startControls);
      if (entry.changed.length) {
        gitPaths(work,['--literal-pathspecs','add','-A'],entry.changed);
        if (!git(work,'diff','--cached','--name-only')) throw Error('Verified edits produced no committable change');
        commit(work,commitMessage(entry));
      }
      if (git(worktree,'status','--porcelain=v1','--untracked-files=all')) throw Error('Worker left changes outside the verified candidate. Inspect its retained worktree.');
      entry.candidate = git(work,'rev-parse','HEAD');
      const current = projectSettings(project);
      const changedAssignment = !isDeepStrictEqual(assignment(current,claim.item.id,repository),spec);
      if (changedAssignment || entry.status === 'pending') {
        entry.resumeStatus ??= entry.status === 'pending' ? 'implemented' : entry.status;
        entry.status = 'pending';
        entry.revalidate = changedAssignment;
        // Registration can precede the commit containing the program. Once a
        // check passes, keep its evidence while waiting for another machine.
        if ((changedChecks || retained?.refreshChecks) && entry.evidence?.remaining.length &&
            !entry.evidence.checks.some(c=>c.status === 'passed')) entry.refreshChecks = true;
        if (changedAssignment) entry.reason = 'Claimed requirements changed. Revalidate the candidate against the updated assignment.';
        entry.retryWhen = changedAssignment ? 'Updated assignment is available' : entry.evidence.remaining.map(scope => {
          const runners = spec.runners.filter(r => r.scopes.includes(scope)).map(r => ({
            runner:r.id, build:r.build, desktopRequired:r.desktop && !spec.desktop,
            missingCapabilities:(r.requires ?? []).filter(c=>!spec.capabilities.includes(c))
          }));
          return {scope,runners,condition:'Enable a compatible runner, register a new build, or supply the missing capability'};
        });
        const head = hashOf(entry);
        mkdirSync(join(root,'pending'),{recursive:true});
        save(join(root,'pending',head+'.json'),entry);
        await queue.engine.checkpoint({...request,scope:claim.scope,token:claim.token,head,why:entry.reason});
        report.status = 'pending';
        continue;
      }
      const receipt = join(run,'candidate-'+turn+'.json');
      save(receipt,entry);
      const outcome = await projectQueue(work,entry.candidate).finish(claim.scope,claim.token,{
        revision:entry.candidate, status:entry.status, report:receipt,
      });
      if (outcome.kind !== 'land') throw Error(outcome.reasons.join('\n'));
      completed = true;
    } catch (error) {
      entry.critique ??= error.critiqueRun;
      if (entry.critique) entry.receipt = {...entry.receipt,usage:recordedUsage(entry.critique)};
      Object.assign(entry,{status:'blocked',reason:error.message});
      // A timeout can leave the only copy of useful work outside a commit.
      // Never stage those files or let a diagnostic mask the original failure.
      try {
        if (!entry.candidate && existsSync(join(worktree,'.git')) &&
            realpathSync(git(worktree,'rev-parse','--show-toplevel'))===realpathSync(worktree)) {
          const count = (...args)=>git(worktree,...args).split('\0').filter(Boolean).length;
          const tracked = count('diff','--name-only','-z',start,'--');
          const untracked = count('ls-files','--others','--exclude-standard','-z');
          if (tracked || untracked) entry.retained = {tracked,untracked};
          // Git removes a linked checkout with the loop's worktrees in it and does not ask. The run's folder stays.
          if (entry.retained && realpathSync(git(project,'rev-parse','--absolute-git-dir')) !== common) {
            const patch = join(run,'turn-'+turn+'.patch');
            try {
              const nested = saveEdits(worktree,start,patch);
              Object.assign(entry.retained,{patch,base:start,...(nested.length && {nested})});
            }
            catch (failure) { entry.retained.unsaved = String(failure.stderr ?? '').trim() || failure.message; }
          }
        }
      } catch { /* Worktree may already be unavailable. */ }
      report.status = 'blocked';
    } finally {
      if (!completed) await queue.engine.release({...request, scope:claim.scope, token:claim.token, why:'Isolated turn stopped before completion'});
      if (entry.status !== 'deferred') {
        save(join(run,'turn-'+turn+'.json'),entry);
        report.turns.push(entry);
      }
    }
    if (!completed) break;
  }
  Object.assign(report,workload());
  save(join(run,'receipt.json'),loopReceipt(report));
  save(join(run,'result.json'),report);
  return report;
}

export async function projectLoops(project, {workers=1, ...options} = {}) {
  if (!Number.isSafeInteger(workers) || workers < 1) throw Error('workers must be a positive integer');
  if (workers === 1) return projectLoop(project,options);
  repairHookGitEnv();
  useFolderRepository(project);
  const {items,mode,config} = projectSettings(project);
  const available = items.filter(item => !options.goal || item.goal === options.goal).length;
  const count = mode === 'ordered' ? 1 : Math.min(workers,Math.max(1,available));
  const outcomes = await paced(config.limits,() => Promise.allSettled(Array.from({length:count}, () => runProjectLoop(project,options))));
  const results = outcomes.map(outcome => outcome.status === 'fulfilled' ? outcome.value :
    {status:'blocked',reason:String(outcome.reason?.message ?? outcome.reason)});
  let status = 'empty';
  if (results.some(result => result.status === 'blocked')) status = 'blocked';
  else if (results.some(result => result.status === 'pending')) status = 'pending';
  else if (results.some(result => result.status === 'completed')) status = 'completed';
  else if (results.some(result => result.status === 'held')) status = 'held';
  return {status, requestedWorkers:workers, workers:results};
}

export async function projectLoopStatus(project) {
  repairHookGitEnv();
  useFolderRepository(project);
  const coordinator = projectQueue(project);
  const root = join(coordinator.state,'loops');
  const view = await coordinator.engine.read(queueGoal);
  const claims = view.claims.map(({body}) => ({item:body.queueItem,worker:body.worker,owner:body.actor,expires:body.expires}));
  const runs = [];
  for (const name of existsSync(root) ? readdirSync(root).filter(n => /^run-[A-Za-z0-9]+$/.test(n)) : []) {
    const run = join(root,name);
    if (!existsSync(join(run,'owner.json'))) continue;
    const owner = read(join(run,'owner.json'));
    const result = join(run,'result.json');
    if (existsSync(result)) {
      const {status,turns,reason} = read(result);
      const rechecks = recheckHistory(run);
      const last = rechecks.filter(r=>r.turn===turns.at(-1)?.turn).at(-1);
      runs.push({run,started:owner.started,status:last?.status ?? status,...(reason && {reason}),turns,...(rechecks.length && {executionStatus:status,rechecks})});
    } else {
      const status = owner.host !== hostname() ? 'remote' : alive(owner.pid) ? 'running' : 'interrupted';
      const claims = readdirSync(run).filter(n=>/^claim-\d+\.json$/.test(n)).sort((a,b)=>parseInt(a.slice(6))-parseInt(b.slice(6)));
      const turns = claims.map(file => {
        const {turn,item,branch,worktree} = read(join(run,file));
        for (const phase of ['turn','candidate']) {
          const saved = join(run,phase+'-'+turn+'.json');
          if (existsSync(saved)) return read(saved);
        }
        return {turn,item,branch,worktree};
      });
      runs.push({run,started:owner.started,status,turns});
    }
  }
  return {claims,recovery:loopRetries(runs),pending:[...(await pendingItems(coordinator,root)).values()],runs:runs.sort((a,b)=>b.started.localeCompare(a.started))};
}
