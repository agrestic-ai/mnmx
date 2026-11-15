#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';

const cwd = process.cwd();
const norm = s => path.posix.normalize(s.replace(/^\.\//, ''));
const exists = p => { try { return fs.statSync(p); } catch (e) { if (e.code === 'ENOENT' || e.code === 'ENOTDIR') return null; throw e; } };
let manifest = 'build.ninja', jobs = 1, dry = false, targets = [];
try {
  for (let i = 2; i < process.argv.length; i++) {
    const a = process.argv[i];
    if (a === '-f') { if (!process.argv[i+1]) throw Error('missing manifest'); manifest = process.argv[++i]; }
    else if (a.startsWith('-f') && a.length > 2) manifest = a.slice(2);
    else if (a === '-j') { jobs = Number(process.argv[++i]); if (!Number.isInteger(jobs) || jobs < 1) throw Error('invalid job count'); }
    else if (a.startsWith('-j') && a.length > 2) { jobs = Number(a.slice(2)); if (!Number.isInteger(jobs) || jobs < 1) throw Error('invalid job count'); }
    else if (a === '-n') dry = true;
    else if (a.startsWith('-')) throw Error('unknown option ' + a);
    else targets.push(norm(a));
  }
  const lines = fs.readFileSync(manifest, 'utf8').replace(/\r\n/g, '\n').split('\n');
  const globals = Object.create(null), rules = Object.create(null), edges = [], producers = new Map(), defaults = [];
  const expand = (s, lookup, depth = 0) => {
    if (depth > 40) throw Error('recursive variable expansion');
    return s.replace(/\$\$|\$\{([^}]+)\}|\$([A-Za-z0-9_-]+)/g, (m, a, b) => m === '$$' ? '$' : lookup(a || b, depth + 1));
  };
  const globalValue = (name, d = 0) => expand(globals[name] ?? '', globalValue, d);
  let block = null;
  for (const raw of lines) {
    if (!raw.trim() || /^\s*#/.test(raw)) continue;
    if (/^\s/.test(raw)) {
      const m = raw.trim().match(/^([\w-]+)\s*=\s*(.*)$/);
      if (!m || !block) throw Error('invalid indented binding: ' + raw);
      block[m[1]] = m[2]; continue;
    }
    block = null;
    let m;
    if ((m = raw.match(/^rule\s+(\S+)\s*$/))) { block = rules[m[1]] = Object.create(null); continue; }
    if ((m = raw.match(/^build\s+(.+?):\s*(\S+)(?:\s+(.*))?$/))) {
      const split = s => expand(s || '', globalValue).trim().split(/\s+/).filter(Boolean);
      const outs = split(m[1]).map(norm), parts = split(m[3]), inputs = [], implicit = [], order = [];
      let dest = inputs;
      for (const part of parts) { if (part === '|') dest = implicit; else if (part === '||') dest = order; else dest.push(norm(part)); }
      const edge = {outs, rule:m[2], inputs, implicit, order, vars:Object.create(null)};
      for (const out of outs) { if (producers.has(out)) throw Error('duplicate output ' + out); producers.set(out, edge); }
      edges.push(edge); block = edge.vars; continue;
    }
    if ((m = raw.match(/^default\s+(.+)$/))) { defaults.push(...expand(m[1], globalValue).trim().split(/\s+/).map(norm)); continue; }
    if ((m = raw.match(/^([\w-]+)\s*=\s*(.*)$/))) { globals[m[1]] = expand(m[2], globalValue); continue; }
    throw Error('invalid manifest line: ' + raw);
  }
  for (const e of edges) if (e.rule !== 'phony' && !rules[e.rule]) throw Error('unknown rule ' + e.rule);
  const value = (e, name) => {
    const lookup = (key, depth = 0) => {
      if (key === 'in') return e.inputs.join(' ');
      if (key === 'out') return e.outs.join(' ');
      const raw = Object.hasOwn(e.vars, key) ? e.vars[key] : (globals[key] ?? '');
      return expand(raw, lookup, depth);
    };
    return expand(rules[e.rule]?.[name] ?? '', lookup);
  };
  const statePath = path.join(cwd, '.ninja-rebuild-state.json');
  let state = {};
  try { state = JSON.parse(fs.readFileSync(statePath, 'utf8')); } catch (e) { if (e.code !== 'ENOENT' && !(e instanceof SyntaxError)) throw e; }
  const key = e => e.outs.join('\u0000');
  const discovered = e => Array.isArray(state[key(e)]?.deps) ? state[key(e)].deps : [];
  const dependencies = e => [...e.inputs, ...e.implicit, ...discovered(e), ...e.order];
  if (!targets.length) {
    if (defaults.length) targets = defaults;
    else { const consumed = new Set(edges.flatMap(dependencies)); targets = edges.flatMap(e => e.outs.filter(o => !consumed.has(o))); if (!targets.length && edges.length) throw Error('no root targets: dependency cycle'); }
  }
  for (const t of targets) if (!producers.has(t)) throw Error('unknown target ' + t);
  const marks = new Map();
  function validate(e) {
    if (marks.get(e) === 1) throw Error('dependency cycle at ' + e.outs[0]);
    if (marks.get(e) === 2) return;
    marks.set(e, 1);
    for (const dep of dependencies(e)) { const p = producers.get(dep); if (p) validate(p); else if (!exists(dep)) throw Error('missing input ' + dep); }
    marks.set(e, 2);
  }
  targets.forEach(t => validate(producers.get(t)));
  let active = 0; const queue = [];
  async function acquire() { if (active >= jobs) await new Promise(resolve => queue.push(resolve)); active++; }
  function release() { active--; if (queue.length) queue.shift()(); }
  let failed = false;
  const memo = new Map();
  async function run(e) {
    if (memo.has(e)) return memo.get(e);
    const promise = (async () => {
      const deps = dependencies(e);
      const results = await Promise.all(deps.map(async d => producers.has(d) ? run(producers.get(d)) : {dirty:false}));
      if (failed) throw Error('build stopped');
      if (e.rule === 'phony') {
        const absentInputless = deps.length === 0 && e.outs.some(o => !exists(o));
        const relevant = [...e.inputs, ...e.implicit, ...discovered(e)];
        const latest = Math.max(0, ...relevant.map(d => Math.max(exists(d)?.mtimeMs ?? 0, results[deps.indexOf(d)]?.mtime ?? 0)));
        return {dirty: absentInputless || relevant.some(d => results[deps.indexOf(d)]?.dirty), mtime: latest};
      }
      const command = value(e, 'command');
      if (!command) throw Error('missing command for ' + e.rule);
      const outStats = e.outs.map(exists), oldest = Math.min(...outStats.map(s => s?.mtimeMs ?? -Infinity));
      const relevant = [...e.inputs, ...e.implicit, ...discovered(e)];
      const dirty = outStats.some(s => !s) || state[key(e)]?.command !== command || relevant.some(d => {
        const p = producers.get(d), idx = deps.indexOf(d), s = exists(d);
        return (p && results[idx]?.dirty) || (s && s.mtimeMs > oldest) || (p?.rule === 'phony' && (results[idx]?.mtime ?? 0) > oldest);
      });
      if (!dirty) return {dirty:false};
      if (dry) { console.log(command); return {dirty:true}; }
      await acquire();
      if (failed) { release(); throw Error('build stopped'); }
      console.log(command);
      const code = await new Promise((resolve, reject) => {
        const child = spawn(command, {shell:true, cwd, stdio:'inherit'});
        child.on('error', reject); child.on('close', (code, signal) => resolve(signal ? 1 : code));
      }).finally(release);
      if (code !== 0) { failed = true; throw Error('command failed (' + code + ')'); }
      let depList = [];
      const depfile = value(e, 'depfile');
      if (depfile) {
        const content = fs.readFileSync(depfile, 'utf8');
        const colon = content.indexOf(':'); if (colon < 0) throw Error('invalid depfile ' + depfile);
        depList = content.slice(colon + 1).trim().split(/\s+/).filter(Boolean).map(norm);
      }
      state[key(e)] = {command, deps: depList};
      fs.writeFileSync(statePath, JSON.stringify(state));
      return {dirty:true};
    })();
    memo.set(e, promise); return promise;
  }
  await Promise.all(targets.map(t => run(producers.get(t))));
} catch (e) { console.error('ninja: ' + (e.message || e)); process.exitCode = 1; }
