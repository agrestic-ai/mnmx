// Shared wire format for the engine and standalone harness executables.
import {channel} from 'node:diagnostics_channel';
import {readFileSync} from 'node:fs';

export interface CommandResult {
  result: unknown;
  exitCode?: number;
  text?: string;
}

const progress = channel('mnmx.cli.progress');

function emit(event: Record<string, unknown>) {
  process.stdout.write(JSON.stringify({version: 1, ...event}) + '\n');
}

function requestArgs(): string[] {
  const usage = 'Expected one JSON request with an args array of command-line strings on stdin';
  let request;
  try {
    request = JSON.parse(readFileSync(0, 'utf8'));
  } catch {
    throw Error(usage);
  }
  if (!request || typeof request !== 'object' || Object.keys(request).length !== 1 ||
      !Array.isArray(request.args) || !request.args.every((arg: unknown) => typeof arg === 'string')) {
    throw Error(usage);
  }
  return request.args;
}

export async function runJson(args: string[], execute: (args: string[]) => Promise<CommandResult>): Promise<number> {
  const update = (data: unknown) => emit({type: 'progress', data});
  try {
    if (args[0] === '-') {
      if (args.length !== 1) throw Error('Pass command arguments either on stdin or on the command line');
      args = requestArgs();
    }
    emit({type: 'started', args});
    progress.subscribe(update);
    const {result, exitCode = 0} = await execute(args);
    emit({type: 'result', exitCode, result: result ?? null});
    return exitCode;
  } catch (error) {
    emit({type: 'error', exitCode: 2, error: error instanceof Error ? error.message : String(error)});
    return 2;
  } finally {
    progress.unsubscribe(update);
  }
}
