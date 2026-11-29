/** Shared by terminal help and the hosted command reference. */
export const harnessCommands = [
  {usage: '--json COMMAND [arguments] | --json -', description: 'Stream versioned JSON Lines events on stdout. Pass a command directly or use - to read one JSON object with an args array from stdin.'},
  {usage: 'feedback submit FILE [--project DIR]', description: 'Record a versioned user or harness observation in the receiving project.'},
  {usage: 'feedback from-run RUN --version OBSERVED [--project DIR]', description: 'Generate feedback from the final attempt of a completed harness run.'},
  {usage: 'feedback triage CONFIG --version CURRENT [--project DIR]', description: 'Review submitted observations against the current project goals and propose goal changes or enqueue work against existing goals.'},
  {usage: 'recheck RUN [--turn N] [--env FILE] [--scratch-env NAME]', description: 'Run the pinned independent verifier on the retained candidate and append its verdict.'},
  {usage: 'jobs [run ID]', description: 'Inspect registered jobs and their observed mnmx invocations, or invoke one job profile.'},
  {usage: 'loop request-data RUN --from REQUEST | loop supply-data RUN --from RECEIPT --file CAPTURE', description: 'Request a bounded coordinator capture or deliver its bytes and usage receipt.'},
  {usage: 'review --profile NAME', description: 'Run a recurring review from mnmx/profiles/NAME.json or .mjs.'},
  {usage: 'evidence GOAL#CRITERION [--history DIRECTORY]', description: 'Read the latest criterion finding and its chronological evidence history.'},
  {usage: 'loop start PROFILE --supervised [--project DIRECTORY] [--goal ID] [--retry RUN]', description: 'Freeze the declared sources and issue a schema-bound review request for the current session.'},
  {usage: 'loop next RUN | loop respond RUN --from FILE | loop apply-early RUN', description: 'Inspect a handoff, validate its response, or apply retained inspection edits to a fresh implementation candidate.'},
  {usage: 'loop doctor PROFILE [--project DIRECTORY] [--smoke]', description: 'Preview the source manifest, stage limits and executables, and optionally rehearse a provider-free handoff.'},
  {usage: 'loop series RUN... [--live] | loop link-outcome RUN GOAL DECISION --config FILE', description: 'Report turn evidence and retries, or associate application events with a signed decision.'},
  {usage: 'doctor CONFIG.json', description: 'Validate reconstruction inputs, locate adapter and check executables, and flag quoted expectations missing from the goal bundle.'},
  {usage: 'abort RUN_DIRECTORY', description: 'Request cancellation of the current run and active process group. Resume after the run records its interruption.'},
  {usage: 'loop [CONFIG] --turns N [--max-repairs N] [--project DIRECTORY] [--goal ID] [--budget N] [--history DIRECTORY]', description: 'Review the project and implement an action under its goals. With active goal maintenance, the loop can accept a goal revision for the turn. A verification failure gives the builder up to N repair attempts in the same turn (default 2).'},
  {usage: 'critique CONFIG [--project DIRECTORY] [--goal ID] [--budget N] [--history DIRECTORY] [--plan-input-token-limit N]', description: 'Investigate up to N goal questions (default 3) and print one prioritized plan. A named goal goes first. Automatic choices use the full index and reserve every third turn for the least recently reviewed goal.'},
  {usage: 'run CONFIG.json --output RUN_DIRECTORY', description: 'Choose a new output directory for the frozen goals and checks. The harness saves each candidate there with its plan and review evidence.'},
  {usage: 'resume RUN_DIRECTORY', description: 'Continue from the last completed stage using the original inputs. Logs from interrupted attempts stay in the run directory.'},
  {usage: 'status RUN_DIRECTORY', description: 'Show the run status and attached diagnostics. Reading a failed run’s status still exits 0.'},
  {usage: 'report RUN_DIRECTORY [--summary]', description: 'Show each attempt’s verdict and which cases it fixed or broke compared with the previous attempt.'},
  {usage: 'compare LEFT_RUN RIGHT_RUN --output NEW_DIRECTORY', description: 'Rerun reviewer probes on the original and both final candidates. Both runs must be finished (pass or exhausted) and pin identical originals, goal bundles, and checks. Use a new output directory outside the runs and their inputs.'},
  {usage: 'attach-diagnostics RUN_DIRECTORY SUITE TARGET_SUMMARY.json', description: 'Attach new case results to the saved attempt whose number and file hashes match the summary. The original verdict stays on record.'},
  {usage: 'scope-export RUN_DIRECTORY --output NEW_LEDGER.json', description: 'Export the expectations that count toward acceptance. The run must have scopeLedger enabled.'},
  {usage: 'scope-revise LEDGER.json GOALS_DIRECTORY REVISION.json --output NEW_LEDGER.json', description: 'Apply the reviewed changes to the ledger for this goal bundle. Use the output ledger in a new run.'},
  {usage: '--help', description: 'Also available as -h or by running mnmx-harness without arguments.'},
];
export const harnessNotes = [
  'Codex, Pi, and Claude Code start fresh sessions. In a command adapter, {request} expands to the request file path.',
  'For run, resume, and report, status pass exits 0 and evidence-incomplete exits 2. Other reported outcomes exit 1. Configuration and execution errors exit 2.',
];
export const help = ['Usage:', ...harnessCommands.map(c => `  mnmx-harness ${c.usage}\n    ${c.description}`), '', ...harnessNotes, ''].join('\n');
