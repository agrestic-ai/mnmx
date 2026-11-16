#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';

const cwd = process.cwd();
const norm = s => path.normalize(s).replace(/^\.\//, '');
const exists = p => { try { return fs.statSync(p); } catch { return null; } };
let manifest = 'build.ninja', jobs = 1, dry = false, targets = [];
try {
  const args = process.argv.slice(2);
  for (let i = 0; i < args.length; i++) {
    let a = args[i];
    if (a === '-f') manifest = args[++i];
    else if (a.startsWith('-f') && a.length > 2) manifest = a.slice(2);
    else if (a === '-j') jobs = Number(args[++i]);
    else if (a.startsWith('-j') && a.length > 2) jobs = Number(a.slice(2));
    else if (a === '-n') dry = true;
    else if (a.startsWith('-')) throw Error(`unknown option ${a}`);
    else targets.push(norm(a));
  }
  if (!manifest || !Number.isInteger(jobs) || jobs < 1) throw Error('invalid arguments');
  const globals = {}, rules = {}, edges = [], producers = new Map(), defaults = [];
  const expand = (str, lookup, stack = []) => String(str ?? '').replace(/\$(\$|\{|[A-Za-z0-9_-]+)/g, (match, token, offset, full) => {
    if (token === '$') return '$';
    if (token === '{') return match; // braced variables are handled separately below
    if (stack.includes(token)) return '';
    return expandAll(lookup(token) ?? '', lookup, [...stack, token]);
  });
  const expandAll = (str, lookup, stack = []) => {
    // Match both forms in one pass so replacement text is not re-expanded accidentally.
    return String(str ?? '').replace(/\$(?:\$|\{([^}]+)\}|([A-Za-z0-9_-]+))/g, (m, braced, bare) => {
      if (m === '$$') return '$';
      const key = braced ?? bare;
      if (stack.includes(key)) return '';
      return expandAll(lookup(key) ?? '', lookup, [...stack, key]);
    });
  };
  const globalExpand = s => expandAll(s, k => globals[k]);
  let block = null;
  for (const original of fs.readFileSync(manifest, 'utf8').split(/\r?\n/)) {
    if (!original.trim() || /^\s*#/.test(original)) continue;
    if (/^\s/.test(original)) {
      const m = original.trim().match(/^([\w.-]+)\s*=\s*(.*)$/);
      if (m && block) block[m[1]] = m[2];
      continue;
    }
    block = null;
    let m;
    if ((m = original.match(/^rule\s+(\S+)\s*$/))) { block = rules[m[1]] = {}; continue; }
    if ((m = original.match(/^build\s+(.+?):\s*(\S+)(?:\s+(.*))?$/))) {
      const outs = globalExpand(m[1]).trim().split(/\s+/).filter(Boolean).map(norm);
      const tokens = globalExpand(m[3] || '').trim().split(/\s+/).filter(Boolean);
      const edge = { outs, rule: m[2], explicit: [], implicit: [], order: [], vars: {}, id: outs.join('|') };
      let category = 'explicit';
      for (const t of tokens) { if (t === '|') category = 'implicit'; else if (t === '||') category = 'order'; else edge[category].push(norm(t)); }
      if (!outs.length) throw Error('edge without output');
      for (const out of outs) { if (producers.has(out)) throw Error(`duplicate output ${out}`); producers.set(out, edge); }
      edges.push(edge); block = edge.vars; continue;
    }
    if ((m = original.match(/^default\s+(.+)$/))) { defaults.push(...globalExpand(m[1]).trim().split(/\s+/).map(norm)); continue; }
    if ((m = original.match(/^([\w.-]+)\s*=\s*(.*)$/))) { globals[m[1]] = globalExpand(m[2]); continue; }
    throw Error(`invalid manifest line: ${original}`);
  }
  const statePath = path.join(cwd, '.ninja-rebuild-state.json');
  let state = {};
  try { state = JSON.parse(fs.readFileSync(statePath, 'utf8')); } catch {}
  const binding = (edge, name) => {
    const rule = rules[edge.rule] || {};
    const lookup = key => {
      if (key === 'in') return edge.explicit.join(' ');
      if (key === 'out') return edge.outs.join(' ');
      if (Object.hasOwn(edge.vars, key)) return edge.vars[key];
      return globals[key] ?? '';
    };
    return expandAll(Object.hasOwn(edge.vars, name) ? edge.vars[name] : (rule[name] ?? ''), lookup);
  };
  for (const edge of edges) {
    if (edge.rule !== 'phony' && !rules[edge.rule]) throw Error(`unknown rule ${edge.rule}`);
    const old = state[edge.id];
    edge.discovered = Array.isArray(old?.deps) ? old.deps.map(norm) : [];
  }
  if (!targets.length) {
    if (defaults.length) targets = defaults;
    else {
      const used = new Set(edges.flatMap(e => [...e.explicit, ...e.implicit, ...e.order]));
      targets = edges.flatMap(e => e.outs.filter(o => !used.has(o)));
      if (!targets.length && edges.length) throw Error('cycle or no root targets');
    }
  }
  for (const t of targets) if (!producers.has(t)) throw Error(`unknown target ${t}`);
  const depsOf = e => [...new Set([...e.explicit, ...e.implicit, ...e.order, ...e.discovered])];
  const marks = new Map();
  function validate(e) {
    if (marks.get(e) === 1) throw Error(`dependency cycle at ${e.outs[0]}`);
    if (marks.get(e) === 2) return;
    marks.set(e, 1);
    for (const dep of depsOf(e)) {
      const p = producers.get(dep);
      if (p) validate(p);
      else if (!exists(dep) && !e.discovered.includes(dep)) throw Error(`missing input ${dep}`);
    }
    marks.set(e, 2);
  }
  for (const t of targets) validate(producers.get(t));
  let active = 0, queue = [];
  async function acquire() { if (active >= jobs) await new Promise(resolve => queue.push(resolve)); active++; }
  function release() { active--; if (queue.length) queue.shift()(); }
  let failed = false;
  async function commandRun(command) {
    await acquire();
    if (failed) { release(); throw Error('build stopped'); }
    try {
      console.log(command);
      const code = await new Promise((resolve, reject) => {
        const child = spawn(command, { shell: true, cwd, stdio: 'inherit' });
        child.on('error', reject); child.on('close', (code, signal) => resolve(signal ? 1 : code));
      });
      if (code !== 0) { failed = true; throw Error(`command failed (${code})`); }
    } finally { release(); }
  }
  const promises = new Map();
  function build(e) {
    if (promises.has(e)) return promises.get(e);
    const promise = (async () => {
      const depNames = depsOf(e);
      const results = await Promise.all(depNames.map(async d => {
        const p = producers.get(d);
        if (p) return [d, await build(p)];
        return [d, { changed: false, time: exists(d)?.mtimeMs ?? null }];
      }));
      const resultMap = new Map(results);
      const normal = [...e.explicit, ...e.implicit, ...e.discovered];
      if (e.rule === 'phony') {
        const times = normal.map(d => resultMap.get(d)?.time).filter(t => t != null);
        const own = e.outs.map(exists).filter(Boolean).map(s => s.mtimeMs);
        const changed = normal.some(d => resultMap.get(d)?.changed) || (!normal.length && !e.order.length && own.length === 0);
        return { changed, time: Math.max(0, ...times, ...own) };
      }
      const command = binding(e, 'command');
      if (!command) throw Error(`missing command for ${e.rule}`);
      const outStats = e.outs.map(exists);
      const oldest = outStats.every(Boolean) ? Math.min(...outStats.map(s => s.mtimeMs)) : null;
      const previous = state[e.id];
      let dirty = oldest === null || !previous || previous.command !== command;
      for (const d of normal) {
        const r = resultMap.get(d);
        if (!r || r.changed || r.time == null || (oldest !== null && r.time > oldest)) dirty = true;
      }
      if (dirty) {
        if (dry) console.log(command);
        else {
          await commandRun(command);
          let discovered = [];
          const depfile = binding(e, 'depfile');
          if (depfile) {
            const content = fs.readFileSync(depfile, 'utf8');
            const colon = content.indexOf(':');
            if (colon < 0) throw Error(`invalid depfile ${depfile}`);
            discovered = content.slice(colon + 1).trim().split(/\s+/).filter(Boolean).map(norm);
          }
          state[e.id] = { command, deps: discovered };
        }
      }
      const stats = e.outs.map(exists).filter(Boolean);
      return { changed: dirty, time: stats.length ? Math.min(...stats.map(s => s.mtimeMs)) : null };
    })();
    promises.set(e, promise); return promise;
  }
  let error;
  try { await Promise.all(targets.map(t => build(producers.get(t)))); }
  catch (e) { error = e; await Promise.allSettled([...promises.values()]); }
  if (!dry) fs.writeFileSync(statePath, JSON.stringify(state));
  if (error) throw error;
} catch (err) { console.error(`ninja: ${err.message}`); process.exitCode = 1; }
