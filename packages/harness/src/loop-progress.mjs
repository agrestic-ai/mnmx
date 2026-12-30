// What a person sees in the terminal while a loop runs and when it ends.
import {channel} from 'node:diagnostics_channel';
import {spawnSync} from 'node:child_process';
import {existsSync} from 'node:fs';
import {join} from 'node:path';
import {fileName, firstSentence, oneLine, ownFile, printable, shellWord, shorten} from './plain-text.mjs';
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

/** Whether a person reads all output, so that the summary takes the place of the JSON report. */
export const summaryOnly = () => Boolean(process.stdout.isTTY && process.stderr.isTTY);

/** Run a loop. In a terminal, list its steps on standard error, and print a summary there after any report. */
export async function watchLoop(work) {
  // With --json these events already have a subscriber, which prints them on standard output.
  if (!process.stderr.isTTY || agents.hasSubscribers) return work();
  const started = Date.now();
  const say = text => process.stderr.write(elapsed(started)+'  '+printable(text)+'\n');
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
  const line = oneLine(text);
  return line.length > 400 ? line.slice(0,400)+'...' : line;
}

// Undefined when no check is set.
function checkResult({receipt, evidence}) {
  const test = receipt?.independentTest, earlier = receipt?.earlierTest;
  const result = ({exitCode}) => exitCode === 0 ? 'passed' : exitCode == null ? 'stopped before it finished' : 'failed with exit code '+exitCode;
  if (test?.command) return result(test);
  if (evidence?.checks?.length) return evidence.checks.filter(c => c.status === 'passed').length+' of '+evidence.checks.length+' registered checks passed';
  if (earlier) return result(earlier)+' and was not run again after the last repair';
  // 'unknown' is the review's receipt: the turn stopped before the time to run a check.
  if (receipt?.command || test === 'unknown') return 'was not run';
}

const listed = names => names.slice(0,10).map(fileName).join(', ')+(names.length > 10 ? ' and '+(names.length-10)+' more' : '');

function acceptAdvice(goalsFile, inProject) {
  if (!goalsFile) return 'write your goals in goals/goals.json';
  return 'edit '+ownFile(goalsFile)+(inProject ? ' and commit it' : '');
}

/** How to give the loop more work after an item is finished. Items are undefined where a queue was empty.
 *  With a list of items, open names the active goals that have none. */
function moreWork(items, open) {
  const item = items.find(Boolean);
  const example = item ? {id:item.id+'-2', goal:item.goal} : {id:'new-id', goal:open?.[0] ?? 'goal-id'};
  const named = open?.slice(0,3) ?? [], more = open?.length-named.length;
  const last = more ? more+' more' : named.length > 1 ? named.pop() : '';
  const start = item ? 'To work on a goal again, add' : !open ? 'Add a goal, or add'
    : (open.length ? named.join(', ')+(last && ' and '+last)+(open.length > 1 ? ' have' : ' has')+' no item yet. ' : '')+'Add';
  return start+' an item with a new ID under "items" in mnmx/loop.json, such as '+
    JSON.stringify({...example, expects:'What should be true'})+'. Commit that file before you run the loop, or Git will refuse to merge the next branch. With "items" set, the loop works only on the items in that list.';
}

function unfinishedEdits({changed, worktree, retained, branch}, inProject) {
  if (!inProject) return changed?.length ? 'The unfinished edits are in your project folder. ' : '';
  // An interrupted turn has no list of changes, and its worktree may hold some.
  if (!retained || (changed?.length === 0 && !retained.patch && !retained.unsaved)) return '';
  const place = 'Any unfinished edits are in '+fileName(worktree)+'. ';
  const lost = 'Git deletes that folder without asking if you remove this checkout';
  if (retained.patch) {
    const nested = retained.nested ? ' The copy does not have the files of '+listed(retained.nested)+', because Git keeps each nested repository apart. Move what you need out of it first.' : '';
    // Another checkout may not have the commit that the turn started from. Git may still count the turn's own branch as in use.
    return place+lost+', so a copy is saved.'+nested+' To bring the edits back, run git switch -c '+branch+'-edits '+retained.base.slice(0,12)+' and then git apply '+shellWord(retained.patch)+' at the top of a checkout. ';
  }
  return place+(retained.unsaved ? lost+', and a copy could not be saved ('+short(retained.unsaved)+'). Move what you need out of it first. ' : '');
}

// The first line of the advice, then any commands.
function nextStep(entry, inProject, goalsFile, settings) {
  const {status, branch, worktree, reason} = entry;
  // The worker branch may have moved by the time someone follows this advice.
  if (status === 'implemented') return inProject ? [
    'To keep the change, merge this commit on the intended branch and run your checks.',
    'git merge '+entry.candidate,
    'Remove the worker copy only if it still has '+branch+' checked out at that commit with no new edits.',
    'git worktree remove '+shellWord(worktree),'git branch -d '+branch]
    : ['Read the change and commit it if you want to keep it. Then run the loop again for the next one.'];
  if (status === 'pending') return ['Deal with the reason above and run the loop again. It continues from the saved result.'];
  if (status === 'proposed') return ['If you agree with the suggestion, '+acceptAdvice(goalsFile,inProject)+'.'+(inProject ? '' : ' Then run the loop again.')];
  if (status === 'no-action') return [inProject ? 'Run the loop again for the next open item.' : 'To review a particular goal, run the loop again with --goal ID.'];
  if (status !== 'blocked') return ['Read what is needed in result.json. "loop supply-data" in npx --no-install mnmx-harness --help hands it over.'];
  const [, missing, evidence] = /^Process failed: spawn (.+?) ENOENT; evidence: (.*)/.exec(reason) ?? [];
  const cause = !missing ? 'Deal with the reason above and run'
    : (/[\\/]check$/.test(evidence) ? 'Install '+missing+' or correct "loopCheck" in '+settings : 'Install '+missing+' or choose another agent under "agents" in '+settings)+'. Then run';
  return [unfinishedEdits(entry,inProject)+cause+' the loop again.'];
}

function summarizeRun({run, project, status, reason, goalsFile, settingsFile, turns = [], queue}, finished) {
  const lines = [], next = new Map();
  const advise = step => next.set(step.join('\n'),step);
  for (const entry of turns) {
    const {changed = [], reviewedGoals, item, branch, base, candidate, receipt} = entry;
    const inProject = Boolean(branch);
    const settings = inProject ? 'mnmx/loop.json' : settingsFile ? ownFile(settingsFile) : 'the settings file, such as mnmx-harness.json';
    const goals = item ? [item.goal] : reviewedGoals ?? [];
    // A suggestion that the turn itself accepted needs no decision.
    const [suggestion, ...others] = (entry.goalProposals ?? []).filter((_, i) => i !== entry.goalDecision?.proposalIndex);
    const prefix = project && changed.length ? spawnSync('git',['-C',project,'rev-parse','--show-prefix'],{encoding:'utf8'}) : {};
    // From the top of the repository, as Git prints them.
    const files = changed.map(file => (prefix.status === 0 ? prefix.stdout.replace(/\r?\n$/,'') : '')+file);
    lines.push('Turn '+entry.turn+' ('+entry.status+'): '+(outcomes[entry.status] ?? ''));
    if (goals.length) lines.push('  Goal: '+goals.join(', '));
    if (entry.reason) lines.push('  Reason: '+short(entry.reason));
    if (entry.summary && entry.status !== 'blocked') lines.push('  What it does: '+shorten(entry.summary,300));
    if (changed.length) lines.push('  Changed: '+listed(files));
    if (changed.length || receipt?.independentTest?.command || entry.evidence?.checks?.length) {
      const check = checkResult(entry);
      lines.push('  Your check: '+(check ?? 'none is set. Add "loopCheck" to '+settings+(inProject || settingsFile ? '' : ',')+' to run one after each change.'));
      if (!check && entry.verification && !entry.reason) lines.push('  The builder\'s own report, not a check: '+shorten(entry.verification,300));
    }
    if (candidate && ['implemented','pending','blocked'].includes(entry.status)) lines.push('  See it: git diff '+base+'...'+candidate);
    else if (changed.length && !inProject) {
      lines.push('  See it: '+(prefix.status === 0 ? 'run git status and git diff. The edits are in your project folder, not committed.' : 'the edits are in your project folder.'));
    }
    if (suggestion) {
      const text = shorten(firstSentence(suggestion.action),300);
      lines.push((entry.status === 'proposed' ? '  Suggestion: ' : '  Also: the reviewer suggests a change to your goals: ')+text+(/[.!?]$/.test(text) ? '' : '.')+
        (shorten(suggestion.action,Infinity).endsWith(text) ? '' : ' The full text is under goalProposals in the full report.')+
        (entry.status === 'proposed' ? '' : ' To accept it, '+acceptAdvice(goalsFile,inProject)+'.')+
        (others.length ? ' '+others.length+' more in goalProposals in result.json.' : ''));
    }
    if (inProject && ['implemented','no-action','proposed'].includes(entry.status)) {
      lines.push('  Queue: item '+(item?.id ?? '')+' is finished and will not run again, even if the item or its goal needs more work.'+
        (entry.status === 'implemented' ? ' The full report says what the builder left open.' : ''));
      finished.push(item);
    }
    advise(nextStep(entry,inProject,goalsFile,settings));
  }
  if (turns.length && reason) {
    lines.push('The loop stopped before the next turn.','  Reason: '+short(reason));
    // A pending turn already gives this advice.
    if (turns.at(-1).status !== 'pending') advise(['Deal with the reason above and run the loop again.']);
  }
  if (!turns.length) {
    lines.push('No turn ran ('+status+'): '+(status === 'pending' ? 'A saved result still waits for evidence.' : outcomes[status] ?? ''));
    if (reason) lines.push('  Reason: '+short(reason));
    if (queue?.items) lines.push('  Waiting: '+queue.items.join(', '));
    if (status === 'empty') finished.push(undefined);
    else advise([status === 'blocked' ? 'Deal with the reason above and run the loop again.' : 'Run npx --no-install mnmx loop --status to see what it waits for.']);
  }
  if (run) lines.push('Full report: '+join(run,'result.json'));
  for (const [first, ...commands] of next.values()) lines.push('Next: '+first,...commands.map(command => '  '+command));
  // No name or answer can add a line of its own.
  return lines.map(printable).join('\n');
}

export function loopSummary(report) {
  const finished = [];
  const workers = report.workers ?? [report];
  const text = workers.map(worker => summarizeRun(worker,finished)).join('\n\n');
  return text+(finished.length ? '\n'+(report.workers ? '\n' : '')+'Next: '+printable(moreWork(finished,workers.find(worker => worker.goalsWithoutItem)?.goalsWithoutItem)) : '');
}
