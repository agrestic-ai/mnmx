/** Shared by terminal help and the hosted command reference. */
export const setupModel = 'gpt-6.1-sol';
export const engineCommands = [
  {usage: 'review --profile NAME', description: 'Run the named project review using the installed @mnmx/harness.'},
  {usage: '--json COMMAND [arguments] | --json -', description: 'Stream versioned JSON Lines events on stdout. Pass a command directly or use - to read one JSON object with an args array from stdin.'},
  {usage: 'loop [--workers N] [--turns N] [--goal ID] | loop --status', description: 'Claim project goals and run each turn in an isolated local Git worktree. Concurrent workers share queue ownership.'},
  {usage: 'init [--goals] [--config PATH]', description: 'Initialize project goals, loop configuration and the Git pilot. Use --goals to adopt an existing config or repeat initialization. The starter keeps its signing keys and audit repository in the common Git directory.'},
  {usage: 'claim-next GOAL [--config PATH]', description: 'Acquire the next eligible project queue item. Only claimed exits 0. Held and empty exit 1.'},
  {usage: 'read GOAL [--config PATH]', description: 'Show the goal, its holds, and its latest record without preparing a submission.'},
  {usage: 'check GOAL [--item ID --claim-token TOKEN] [--config PATH]', description: 'Preview the decision without landing the change. A verdict of fail or unknown exits 1.'},
  {usage: 'submit GOAL [--item ID --claim-token TOKEN] [--config PATH]', description: 'Prepare fresh evidence and attempt to land the change, even if you already ran check. A rejection exits 1.'},
  {usage: 'setup [DIRECTORY] [--dry-run] [--model MODEL] [--codex PATH]', description: `Create or update AGENTS.md using your authenticated Codex CLI. DIRECTORY defaults to the current directory. --dry-run still calls the model and prints the proposed text. --model defaults to ${setupModel}. --codex selects the executable.`},
  {usage: 'pilot init STATE', description: 'Create the CI recorder’s audit repository and keys in a new directory. Readers need the repository and trusted public.json. Keep private.json on the recorder.'},
  {usage: 'pilot record STATE LOCAL_REPO COMMIT RUN pass|fail|unknown', description: 'Record the supplied CI verdict for the full SHA-1 commit ID. Reuse RUN when retrying the same observation. The command exits 0 once it records the verdict, even when CI failed.'},
  {usage: 'pilot replay AUDIT.git PUBLIC.json GOAL COMMIT RUN', description: 'Verify the saved evidence and reproduce the decision using public keys. GOAL is pilot.ci for CI receipts or demo for the starter. A verified rejection exits 0.'},
  {usage: '--help', description: 'Also available as -h or by running mnmx without arguments.'},
  {usage: '--version', description: 'Print the installed engine package version. The short form is -v.'},
];

export const engineNotes = [
  'The default config, ./mnmx.config.mjs, runs as JavaScript. Load only a config you trust.',
  'Export an adapter with an engine, or a factory that takes the mnmx API and returns the adapter. The factory can be async. For check and submit, supply adapter.submission(goal) to build the request.',
  'Results from read, check, and submit are JSON. Success exits 0. A usage, configuration, or execution error exits 2.',
];

export const help = ['Usage: mnmx <command> [arguments]', '', ...engineCommands.map(c => `  mnmx ${c.usage}\n    ${c.description}`), '', ...engineNotes, ''].join('\n');
