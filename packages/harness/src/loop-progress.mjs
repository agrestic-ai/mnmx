// What a person sees in the terminal while a loop runs and when it ends.
import {channel} from 'node:diagnostics_channel';
import {spawnSync} from 'node:child_process';
import {existsSync} from 'node:fs';
import {join} from 'node:path';
import {projectLoops} from './project-loop.mjs';
import {read} from './storage.mjs';

const agents = channel('mnmx.cli.progress'), checks = channel('mnmx.loop.check');

const steps = {
  'critique-select':'Choosing what to work on',
  'critique-review':'Reviewing the project',
  'critique-plan':'Planning the change',
  'critique-goal-decision':'Deciding on a suggested change to your goals',
  'critique-implement':'Making the change',
};

function describe({stage, attempt, directory}) {
  const file = join(directory,'request.json');
  const request = existsSync(file) ? read(file) : {};
  const goals = request.goal?.id ? [request.goal.id] : request.action?.goals ?? request.reviews?.map(r => r.goalId) ?? [];
  const step = attempt > 1 ? 'Repairing the change (attempt '+attempt+')' : steps[stage] ?? 'Checking the result';
  return step + (goals.length ? ' for goal '+goals.join(', ') : '');
}

function elapsed(started) {
  const seconds = Math.floor((Date.now()-started)/1000);
  return (seconds < 60 ? seconds+'s' : Math.floor(seconds/60)+'m '+String(seconds%60).padStart(2,'0')+'s').padStart(7);
}

/** Run a loop. In a terminal, list its steps on standard error, and print a summary there after the report. */
export async function watchLoop(work) {
  // With --json these events already have a subscriber, which prints them on standard output.
  if (!process.stderr.isTTY || agents.hasSubscribers) return work();
  const started = Date.now();
  const say = text => process.stderr.write(elapsed(started)+'  '+text+'\n');
  let last;
  const show = event => {
    if (!last) say('Started. A turn usually takes 2 to 20 minutes.');
    last = describe(event);
    say(last);
  };
  agents.subscribe(show);
  checks.subscribe(show);
  const timer = setInterval(() => say('Still working.'+(last ? ' Last step started: '+last : '')),60000);
  try {
    const report = await work();
    // The command prints the report first.
    process.once('exit',() => process.stderr.write('\n'+loopSummary(report)+'\n'));
    return report;
  } finally {
    clearInterval(timer);
    agents.unsubscribe(show);
    checks.unsubscribe(show);
  }
}

export const watchProjectLoops = (project, options) => watchLoop(() => projectLoops(project,options));

const outcomes = {
  implemented:'A change is ready for you to review.',
  'no-action':'The review did not find a change to make.',
  proposed:'The reviewer suggests a change to your goals. No files were changed.',
  pending:'The result is saved but not finished.',
  blocked:'The turn stopped before a change was ready.',
  'awaiting-capture':'The review needs data that it could not get.',
  'awaiting-capture-window':'The review needs data that it could not get.',
  empty:'There is no open item to work on.',
  held:'Another run is working on the next item.',
};

function short(text) {
  const line = String(text).replace(/\s+/g,' ').trim();
  return line.length > 400 ? line.slice(0,400)+'...' : line;
}

function checkLine({receipt, evidence}, settings) {
  const test = receipt?.independentTest;
  if (test?.command) return test.exitCode === 0 ? 'passed' : test.exitCode == null ? 'stopped before it finished' : 'failed with exit code '+test.exitCode;
  if (evidence?.checks?.length) return evidence.checks.filter(c => c.status === 'passed').length+' of '+evidence.checks.length+' registered checks passed';
  // 'unknown' is the review's receipt: the turn stopped before the time to run a check.
  return receipt?.command || test === 'unknown' ? 'was not run' : 'none is set. Add "loopCheck" to '+settings+' to run one after each change.';
}

const quoted = path => /^[\w./\\:-]+$/.test(path) ? path : '"'+path+'"';

const newItem = 'add an item with a new ID under "items" in mnmx/loop.json, such as {"id": "new-id", "goal": "goal-id", "expects": "What should be true"}. With "items" set, the loop works only on the items in that list';

function nextStep(entry, inProject) {
  const {status, changed = [], branch, worktree, retained, reason} = entry;
  const missing = /Process failed: spawn (\S+) ENOENT/.exec(reason)?.[1];
  if (missing) return 'Install '+missing+' or choose another agent under "agents" in the settings file. Then run the loop again.';
  if (status === 'implemented') return inProject ? 'To keep the change, run git merge '+branch+'. Then delete its working copy with git worktree remove '+quoted(worktree)
    : 'Read the change and commit it if you want to keep it. Then run the loop again for the next one.';
  if (status === 'pending') return 'Deal with the reason above and run the loop again. It continues from the saved result.';
  if (status === 'proposed') return 'Read goalProposals in result.json. If you agree, edit your goals file'+(inProject ? ' and '+newItem+'. Then' : ' and')+' run the loop again.';
  if (status === 'no-action') return inProject ? 'Run the loop again for the next open item. To review this goal again, '+newItem+'.'
    : 'To review a particular goal, run the loop again with --goal ID.';
  if (status !== 'blocked') return 'Read what is needed in result.json. "loop supply-data" in mnmx-harness --help hands it over.';
  // An interrupted turn has no list of changes, and its worktree may hold some.
  const edits = inProject ? retained && entry.changed?.length !== 0 && 'Any unfinished edits are in '+worktree+'. ' : changed.length && 'The unfinished edits are in your project folder. ';
  return (edits || '')+'Deal with the reason above and run the loop again.';
}

function summarizeRun({run, project, status, reason, turns = [], queue}) {
  const lines = [], next = new Set();
  for (const entry of turns) {
    const {changed = [], reviewedGoals, item, branch, base, candidate, receipt, goalProposals} = entry;
    const inProject = Boolean(branch);
    const goals = item ? [item.goal] : reviewedGoals ?? [];
    lines.push('Turn '+entry.turn+' ('+entry.status+'): '+(outcomes[entry.status] ?? ''));
    if (goals.length) lines.push('  Goal: '+goals.join(', '));
    if (entry.reason) lines.push('  Reason: '+short(entry.reason));
    if (changed.length) lines.push('  Changed: '+changed.slice(0,10).join(', ')+(changed.length > 10 ? ' and '+(changed.length-10)+' more' : ''));
    if (changed.length || receipt?.independentTest?.command || entry.evidence?.checks?.length) lines.push('  Your check: '+checkLine(entry,inProject ? 'mnmx/loop.json' : 'the settings file, such as mnmx-harness.json,'));
    if (candidate && ['implemented','pending'].includes(entry.status)) lines.push('  See it: git diff '+base.slice(0,12)+'...'+branch);
    else if (changed.length && !inProject) {
      const git = spawnSync('git',['-C',project,'rev-parse','--is-inside-work-tree']).status === 0;
      lines.push('  See it: '+(git ? 'run git status and git diff. The edits are in your project folder, not committed.' : 'the edits are in your project folder.'));
    }
    if (goalProposals?.length && entry.status !== 'proposed') lines.push('  Also: the reviewer suggests a change to your goals. See goalProposals in result.json.');
    next.add(nextStep(entry,inProject));
  }
  if (!turns.length) {
    lines.push('No turn ran ('+status+'): '+(status === 'pending' ? 'A saved result still waits for evidence.' : outcomes[status] ?? ''));
    if (reason) lines.push('  Reason: '+short(reason));
    if (queue?.items) lines.push('  Waiting: '+queue.items.join(', '));
    next.add(status === 'empty' ? 'Add a goal, or '+newItem+'.'
      : status === 'blocked' ? 'Deal with the reason above and run the loop again.' : 'Run npx --no-install mnmx loop --status to see what it waits for.');
  }
  if (run) lines.push('Full report: '+join(run,'result.json'));
  return [...lines,...[...next].map(text => 'Next: '+text)].join('\n');
}

export function loopSummary(report) {
  return (report.workers ?? [report]).map(summarizeRun).join('\n\n');
}
