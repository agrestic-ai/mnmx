#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';

const cwd = process.cwd();
const norm = s => path.normalize(s).replace(/^\.\//, '').replace(/\/$/, '') || '.';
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
  const globals = Object.create(null), rules = Object.create(null), edges = [], producers = new Map(), defaults = [];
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
    if ((m = original.match(/^rule\s+(\S+)\s*$/))) { block = rules[m[1]] = Object.create(null); continue; }
    if ((m = original.match(/^build\s+(.+?):\s*(\S+)(?:\s+(.*))?$/))) {
      const outs = globalExpand(m[1]).trim().split(/\s+/).filter(Boolean).map(norm);
      const tokens = globalExpand(m[3] || '').trim().split(/\s+/).filter(Boolean);
      const edge = { outs, rule: m[2], explicit: [], implicit: [], order: [], vars: Object.create(null), id: outs.join('|') };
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
  const occupied = new Set(edges.flatMap(e => [...e.outs, ...e.explicit, ...e.implicit, ...e.order]));
  // Use a tagged, unclaimed file and avoid all manifest paths, including depfiles.
  for (const e of edges) {
    const rule = rules[e.rule] || Object.create(null);
    const lookup = k => k === 'in' ? e.explicit.join(' ') : k === 'out' ? e.outs.join(' ') : (Object.hasOwn(e.vars, k) ? e.vars[k] : globals[k]);
    const dep = expandAll(e.vars.depfile ?? rule.depfile ?? '', lookup);
    if (dep) occupied.add(norm(dep));
  }
  let statePath, state = Object.create(null);
  for (let i = 0; ; i++) {
    const name = `.ninja-rebuild-internal-${i}.json`;
    if (occupied.has(name)) continue;
    const candidate = path.join(cwd, name);
    if (!exists(candidate)) { statePath = candidate; break; }
    try {
      const data = JSON.parse(fs.readFileSync(candidate, 'utf8'));
      if (data.format === 'ninja-rebuild-state-v1' && Array.isArray(data.entries)) {
        statePath = candidate; state = Object.assign(Object.create(null), Object.fromEntries(data.entries)); break;
      }
    } catch {}
  }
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
  const marks = new Map(), ordered = [];
  for (const target of targets) {
    const stack = [[producers.get(target), false]];
    while (stack.length) {
      const [e, finish] = stack.pop();
      if (finish) { marks.set(e, 2); ordered.push(e); continue; }
      if (marks.get(e) === 1) throw Error(`dependency cycle at ${e.outs[0]}`);
      if (marks.get(e) === 2) continue;
      marks.set(e, 1); stack.push([e, true]);
      const deps = depsOf(e);
      for (let i = deps.length - 1; i >= 0; i--) {
        const dep = deps[i], p = producers.get(dep);
        if (p) stack.push([p, false]);
        else if (!exists(dep) && (e.explicit.includes(dep) || e.implicit.includes(dep) || e.order.includes(dep))) throw Error(`missing input ${dep}`);
      }
    }
  }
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
        if (p) {
          const result = await promises.get(p);
          if (p.rule === 'phony' && !p.explicit.length && !p.implicit.length && !p.order.length && !p.discovered.length)
            return [d, { changed: !exists(d), time: exists(d)?.mtimeMs ?? 0 }];
          if (p.rule !== 'phony')
            return [d, { ...result, time: exists(d)?.mtimeMs ?? null }];
          return [d, result];
        }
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
          delete state[e.id];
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
  try { for (const edge of ordered) build(edge); await Promise.all(targets.map(t => promises.get(producers.get(t)))); }
  catch (e) { error = e; await Promise.allSettled([...promises.values()]); }
  if (!dry) fs.writeFileSync(statePath, JSON.stringify({format: 'ninja-rebuild-state-v1', entries: Object.entries(state)}));
  if (error) throw error;
} catch (err) { console.error(`ninja: ${err.message}`); process.exitCode = 1; }
