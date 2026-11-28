import {AsyncLocalStorage} from 'node:async_hooks';
import {existsSync, renameSync, writeFileSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {hostname} from 'node:os';
import {alive, read, save} from './storage.mjs';

export const runControl = new AsyncLocalStorage();

export function abortRequested() {
  const marker = runControl.getStore();
  return marker !== undefined && existsSync(marker);
}

export function requestAbort(root) {
  const owner = read(join(root, '.lock', 'owner.json'));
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

export function liveStatus(root) {
  const status = read(join(root, 'status.json'));
  if (status.status === 'running' && status.invocation) {
    status.activity = read(join(status.invocation, 'activity.json'));
  }
  return status;
}
