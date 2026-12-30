import {AsyncLocalStorage} from 'node:async_hooks';
import {existsSync, lstatSync, realpathSync, renameSync, writeFileSync} from 'node:fs';
import {dirname, join, resolve} from 'node:path';
import {hostname} from 'node:os';
import {alive, read, save} from './storage.mjs';

export const runControl = new AsyncLocalStorage();

export function abortRequested() {
  const marker = runControl.getStore();
  return marker !== undefined && existsSync(marker);
}

// Reconstruction publishes these together, before the first status or lock.
// A project or supervised review may already have its own status and owner.
export function reconstructionRoot(output) {
  const path = resolve(output);
  try {
    const entry = name => lstatSync(join(path, name), {throwIfNoEntry:false});
    if (entry('state.json')?.isFile() && entry('manifest.json')?.isFile() && entry('baseline')?.isDirectory()) {
      throw Error('This is a supervised review. Inspect it with npx --no-install mnmx-harness loop doctor --run RUN.');
    }
    if (entry('pins.json')?.isFile() && entry('config.json')?.isFile() && entry('attempts')?.isDirectory()) {
      // A folder with matching names may still have a lock owned by another tool.
      const pins = read(join(path, 'pins.json'));
      if (typeof pins?.configPath === 'string' && typeof pins.config === 'string' &&
          pins.bundle?.files && pins.checks?.files) return realpathSync(path);
    }
  } catch (error) {
    if (error instanceof SyntaxError) throw Error('Cannot read pins.json. Check the reconstruction directory before continuing.');
    if (error.code !== 'ENOTDIR') throw error;
  }
  throw Error('Choose the reconstruction directory you gave mnmx-harness run with --output.');
}

export function requestAbort(output) {
  const root = reconstructionRoot(output);
  const file = join(root, '.lock', 'owner.json');
  if (!existsSync(file)) throw Error('No active reconstruction to stop. Check the last result with npx --no-install mnmx-harness status RUN_DIRECTORY.');
  const owner = read(file);
  const status = read(join(root, 'status.json'));
  if (status.status !== 'running' || owner.token !== status.token) throw Error('No active run owns this status');
  if (owner.host === hostname() && !alive(owner.pid)) throw Error('Run owner has exited. Inspect the last active invocation before resuming.');
  const marker = join(root, '.abort-' + owner.token);
  if (!existsSync(marker)) {
    try { save(marker, {token: owner.token}); } catch (error) { if (error.code !== 'EEXIST') throw error; }
  }
  return {status: 'abort-requested', run: root};
}

export function activeInvocation(dir) {
  const marker = runControl.getStore();
  if (!marker) return;
  const path = join(dirname(marker), 'status.json');
  const status = read(path);
  const temp = path + '.invocation';
  writeFileSync(temp, JSON.stringify({...status, invocation:dir}));
  renameSync(temp, path);
}

export function liveStatus(output) {
  const root = reconstructionRoot(output);
  const file = join(root, 'status.json');
  if (!existsSync(file)) throw Error('No status has been recorded. If no worker is active, use npx --no-install mnmx-harness resume RUN_DIRECTORY.');
  const status = read(file);
  if (status.status === 'running' && status.invocation) {
    status.activity = read(join(status.invocation, 'activity.json'));
  }
  return status;
}
