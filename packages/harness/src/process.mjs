import {spawn, spawnSync} from 'node:child_process';
import {writeFileSync, appendFileSync, renameSync} from 'node:fs';
import {join} from 'node:path';
import {hostname} from 'node:os';
import {save} from './storage.mjs';
import {abortRequested, activeInvocation} from './run-control.mjs';

export function argv(template, values, name = 'A command') {
  // Show a person's own text as a list, unless only a shell can say where its words end.
  const words = typeof template === 'string' && !/["'`\\&|;<>$*?~()]|^\s*\w+=/.test(template) ? template.split(/\s+/).filter(Boolean) : [];
  if (!Array.isArray(template) || !template.length || template.some(x => typeof x !== 'string' || !x)) throw Error(name + ' must be a list of words' +
    (words.length ? '. Write it as [' + words.map(word => JSON.stringify(word)).join(', ') + '].' : ', for example ["npm", "test"]'));
  return template.map(x => Object.entries(values).reduce((s, [k, v]) => s.replaceAll('{'+k+'}', v), x));
}

export async function execute(command, {cwd, dir, timeoutMs, input = '', observe, env = {}, inheritEnv = true}) {
  if (abortRequested()) throw Error('Run aborted');
  const stdoutChunks = [], stderrChunks = [];
  const stdoutPath = join(dir, 'stdout.log'), stderrPath = join(dir, 'stderr.log');
  writeFileSync(stdoutPath, '', {flag:'wx'});
  writeFileSync(stderrPath, '', {flag:'wx'});
  const started = new Date().toISOString();
  save(join(dir, 'invocation.json'), {command, cwd, started});
  const activity = {started, lastOutput: null, stdoutBytes: 0, stderrBytes: 0};
  const activityPath = join(dir, 'activity.json');
  function publish() {
    writeFileSync(activityPath+'.tmp', JSON.stringify(activity));
    renameSync(activityPath+'.tmp', activityPath);
  }
  publish();
  activeInvocation(dir);
  const result = await new Promise(done => {
    const child = spawn(command[0], command.slice(1), {cwd, stdio:['pipe','pipe','pipe'],
      env: {...(inheritEnv ? process.env : {}), ...env, npm_config_update_notifier: 'false'}, detached: process.platform !== 'win32'});
    let error = null, dirty = false;
    function stop(reason) {
      error ??= reason;
      if (!child.pid) return;
      try {
        if (process.platform === 'win32') spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F']);
        else process.kill(-child.pid, 'SIGKILL');
      } catch { /* Process group already exited. */ }
    }
    const interrupt = () => stop('interrupted');
    process.on('SIGINT', interrupt);
    process.on('SIGTERM', interrupt);
    const timer = setTimeout(() => stop('timeout'), timeoutMs);
    const monitor = setInterval(() => {
      if (abortRequested()) stop('aborted');
      if (dirty) { publish(); dirty = false; }
    }, 500);
    if (child.pid) save(join(dir, 'process.json'), {pid:child.pid, host:hostname()});
    child.stdin.on('error', () => {});
    child.stdin.end(input);
    function collect(stream, data) {
      appendFileSync(stream === 'stdout' ? stdoutPath : stderrPath, data);
      (stream === 'stdout' ? stdoutChunks : stderrChunks).push(data);
      activity[stream+'Bytes'] += data.length;
      activity.lastOutput = new Date().toISOString();
      if (stream === 'stdout' && observe && !error) {
        try { observe(data, activity); } catch (cause) { stop(cause.message); }
      }
      dirty = true;
      if (activity.stdoutBytes + activity.stderrBytes > 16*1024*1024) stop('output-limit');
    }
    child.stdout.on('data', data => collect('stdout', data));
    child.stderr.on('data', data => collect('stderr', data));
    child.on('error', e => { error = e.message; });
    child.on('close', (code, signal) => {
      clearTimeout(timer);
      clearInterval(monitor);
      process.removeListener('SIGINT', interrupt);
      process.removeListener('SIGTERM', interrupt);
      publish();
      done({code, signal, error, finished:new Date().toISOString()});
    });
  });
  save(join(dir, 'exit.json'), result);
  if (result.error || result.code !== 0) {
    const tail = Buffer.concat(stderrChunks).toString('utf8').trim().slice(-1600);
    const permission = /EACCES|EPERM|permission denied|operation not permitted/i.test(tail)
      ? '\nCheck write permissions for the path named by the process before retrying.' : '';
    throw Error('Process failed: ' + (result.error ?? result.signal ?? result.code) + '; evidence: ' + dir +
      (tail ? '\n' + tail : '') + permission);
  }
  return Buffer.concat(stdoutChunks).toString('utf8');
}
