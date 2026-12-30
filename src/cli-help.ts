/** Shared by terminal help and the hosted command reference. */
export const setupModel = 'gpt-6.3-astra';
/** The command to type after an install in the project, where the shell does not find mnmx by itself. */
export const mnmxCommand = 'npx --no-install mnmx';
/** Shown above the commands, because the reference gives each one without npx. */
export const shellAdvice = (bin: string) => `If your shell does not find ${bin}, type npx --no-install ${bin} in its place.`;
export const engineCommands = [
  {usage: 'reading FILE --intent FILE [--revise | --playback | --audio-model NAME] [--audio-url URL] [--mute] [--from RUN] [--title TITLE] [--ffmpeg PATH] [--model MODEL] [--codex PATH]', description: `Screen text, images, sampled video or a playback packet. Use --audio-model with a local audio/vision server to listen to the decoded soundtrack. Use --revise for text or --from to assess a newly rendered media revision. The default Codex model is ${setupModel}.`},
  {usage: 'reading --compare RUN', description: 'Retry the local audio-model comparison using its saved blind reading and delivery evidence.'},
  {usage: 'reading --record RUN --response FILE [--model MODEL] [--codex PATH]', description: 'Record a playback response against its pinned media and compare what the viewer actually saw and heard with the creator’s intent.'},
  {usage: 'align [--source codex|claude|pi] [--history-dir PATH] [--since DATE] [--limit N] [--evidence] [--model MODEL] [--codex PATH]', description: `Review project goals against historical user messages using Codex. Use --evidence for a local preview. The default Codex model is ${setupModel}.`},
  {usage: 'recheck RUN [--turn N] [--env FILE] [--scratch-env NAME]', description: 'Run the pinned independent verifier on the retained candidate and append its verdict.'},
  {usage: 'jobs [run ID]', description: 'Inspect registered jobs and their observed mnmx invocations, or invoke one job profile.'},
  {usage: 'loop request-data RUN --from REQUEST | loop supply-data RUN --from RECEIPT --file CAPTURE', description: 'Request a bounded coordinator capture or deliver its bytes and usage receipt.'},
  {usage: 'review --profile NAME', description: 'Run the named project review using the installed @mnmx/harness.'},
  {usage: '--json COMMAND [arguments] | --json -', description: 'Stream versioned JSON Lines events on stdout. Pass a command directly or use - to read one JSON object with an args array from stdin.'},
  {usage: 'loop [--workers N] [--turns N] [--goal ID] | loop --status', description: 'Use --status to see claims, saved turns and worktree paths without starting a worker. Otherwise the loop claims items from the shared queue and runs each turn in a separate Git worktree. The terminal shows a summary. Pipe the output for the JSON report.'},
  {usage: 'loop start PROFILE --supervised [--key SCHEDULE_SLOT] | loop next RUN | loop respond RUN --from FILE', description: 'Drive isolated review and implementation stages from the current session using the installed harness. Use loop doctor PROFILE --smoke for a provider-free rehearsal.'},
  {usage: 'explain [GOAL] JOB.json [--config PATH]', description: 'Show included and excluded criteria and the job metadata fields used to route each entry.'},
  {usage: 'loop continue RUN [--driver EXECUTABLE] | loop doctor --run RUN', description: 'Continue an admitted supervised run or inspect a saved run and its next action.'},
  {usage: 'outcome GOAL DECISION_HASH [--config PATH]', description: 'Join a verified signed decision to application events and terminal status.'},
  {usage: 'init [--goals] [--config PATH]', description: 'Initialize project goals, loop configuration and the Git pilot. It names the files to commit before you run the loop. Use --goals to adopt an existing config or repeat initialization. The starter keeps its signing keys and audit repository in the common Git directory.'},
  {usage: 'project create PATH --outcome ID --statement TEXT', description: 'Create a descendant project with an editable outcome and its own queue. Run from its initialized parent. It starts with the parent’s agents and limits.'},
  {usage: 'project show', description: 'Show the current initialized project, its lineage, goal definitions, agent settings, and eligible and finished queue items as JSON.'},
  {usage: 'project tree', description: 'Show the current initialized project and its descendants as JSON.'},
  {usage: 'claim-next GOAL [--config PATH]', description: 'Acquire the next eligible project queue item. Only claimed exits 0. Held and empty exit 1.'},
  {usage: 'read GOAL [--config PATH]', description: 'Show the goal, its holds, and its latest record without preparing a submission.'},
  {usage: 'check GOAL [--item ID --claim-token TOKEN] [--config PATH]', description: 'Preview the decision without landing the change. A verdict of fail or unknown exits 1.'},
  {usage: 'submit GOAL [--item ID --claim-token TOKEN] [--config PATH]', description: 'Prepare fresh evidence and attempt to land the change, even if you already ran check. A rejection exits 1.'},
  {usage: 'setup [DIRECTORY] [--dry-run] [--model MODEL] [--codex PATH]', description: `Create or update AGENTS.md using your authenticated Codex CLI. DIRECTORY defaults to the current directory. --dry-run still calls the model and prints the proposed text. --model defaults to ${setupModel}. --codex selects the executable.`},
  {usage: 'pilot init STATE', description: 'Create the CI recorder’s audit repository and keys in a new directory. Readers need the repository and trusted public.json. Keep private.json on the recorder.'},
  {usage: 'pilot record STATE LOCAL_REPO COMMIT RUN pass|fail|unknown', description: 'Record the supplied CI verdict for the full SHA-1 commit ID. Reuse RUN when retrying the same observation. The command exits 0 once it records the verdict, even when CI failed.'},
  {usage: 'pilot runs AUDIT.git PUBLIC.json GOAL COMMIT', description: 'Verify the signed history and list the saved runs for a full SHA-1 commit ID. GOAL is pilot.ci for CI receipts or demo for the starter. Check each listed run with pilot replay.'},
  {usage: 'pilot replay AUDIT.git PUBLIC.json GOAL COMMIT RUN', description: 'Verify the saved evidence and reproduce the decision using public keys. GOAL is pilot.ci for CI receipts or demo for the starter. A verified rejection exits 0.'},
  {usage: '--help', description: 'Also available as -h or by running mnmx without arguments.'},
  {usage: '--version', description: 'Print the installed engine package version. The short form is -v.'},
];

export const engineNotes = [
  'The default config, ./mnmx.config.mjs, runs as JavaScript. Load only a config you trust.',
  'Export an adapter with an engine, or a factory that takes the mnmx API and returns the adapter. The factory can be async. For check and submit, supply adapter.submission(goal) to build the request.',
  'Results from read, check, and submit are JSON. Success exits 0. A usage, configuration, or execution error exits 2.',
  'In a terminal, init and project create print only their notes and the next command, and errors are plain text. Sent to a file or another program, all of it is JSON.',
];

export const help = ['Usage: mnmx <command> [arguments]', shellAdvice('mnmx'), '', ...engineCommands.map(c => `  mnmx ${c.usage}\n    ${c.description}`), '', ...engineNotes, ''].join('\n');
