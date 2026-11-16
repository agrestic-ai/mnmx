#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';

const cwd = process.cwd();
let manifest = 'build.ninja', jobs = 1, dry = false, targets = [];
function fail(s) { throw new Error(s); }
try {
  const args = process.argv.slice(2);
  for (let i = 0; i < args.length; i++) {
    let a = args[i];
    if (a === '-f' || a === '-j') { if (++i >= args.length) fail(`Missing argument to ${a}`); if (a === '-f') manifest = args[i]; else jobs = Number(args[i]); }
    else if (a.startsWith('-j') && a.length > 2) jobs = Number(a.slice(2));
    else if (a.startsWith('-f') && a.length > 2) manifest = a.slice(2);
    else if (a === '-n') dry = true;
    else if (a.startsWith('-')) fail(`Unknown option ${a}`);
    else targets.push(a);
  }
  if (!Number.isInteger(jobs) || jobs < 1) fail('Invalid job count');
  const norm = s => { const p = path.posix.normalize(s.replaceAll('\\', '/')); return p.length > 1 ? p.replace(/\/+$/, '') : p; };
  const globals = Object.create(null), rules = new Map(), nodes = new Map(), edges = [], defaults = [];
  function expand(str, lookup, stack = []) {
    return str.replace(/\$(\$|\{|[A-Za-z0-9_-]+)/g, (whole, name, offset) => {
      if (name === '$') return '$';
      if (name === '{') { // handled below by a separate expression
        return whole;
      }
      if (stack.includes(name)) return '';
      return lookup(name, [...stack, name]) ?? '';
    }).replace(/\$\{([A-Za-z0-9_-]+)\}/g, (_, name) => stack.includes(name) ? '' : (lookup(name, [...stack, name]) ?? ''));
  }
  const globalLookup = name => globals[name] ?? '';
  const lines = fs.readFileSync(path.resolve(cwd, manifest), 'utf8').replace(/\r\n/g, '\n').split('\n');
  let block = null;
  for (let raw of lines) {
    if (!raw.trim() || /^\s*#/.test(raw)) continue;
    if (/^\s/.test(raw)) {
      const m = raw.trim().match(/^([\w-]+)\s*=\s*(.*)$/); if (!m || !block) fail(`Invalid binding: ${raw}`);
      block.vars[m[1]] = m[2]; continue;
    }
    block = null;
    let m;
    if ((m = raw.match(/^rule\s+(\S+)\s*$/))) { block = {vars:Object.create(null)}; rules.set(m[1], block); }
    else if ((m = raw.match(/^build\s+(.+?):\s*(\S+)(?:\s+(.*))?$/))) {
      const outs = expand(m[1], globalLookup).trim().split(/\s+/).map(norm);
      const words = expand(m[3] || '', globalLookup).trim().split(/\s+/).filter(Boolean);
      let mode = 0; const ins = [[],[],[]];
      for (const w of words) { if (w === '|') mode = 1; else if (w === '||') mode = 2; else ins[mode].push(norm(w)); }
      const edge = {outs, rule:m[2], explicit:ins[0], implicit:ins[1], order:ins[2], vars:Object.create(null), id:edges.length};
      for (const o of outs) { if (nodes.has(o)) fail(`Multiple rules for ${o}`); nodes.set(o, edge); }
      edges.push(edge); block = edge;
    } else if ((m = raw.match(/^default\s+(.+)$/))) defaults.push(...expand(m[1], globalLookup).trim().split(/\s+/).map(norm));
    else if ((m = raw.match(/^([\w-]+)\s*=\s*(.*)$/))) globals[m[1]] = expand(m[2], globalLookup);
    else fail(`Invalid manifest line: ${raw}`);
  }
  for (const e of edges) if (e.rule !== 'phony' && !rules.has(e.rule)) fail(`Unknown rule ${e.rule}`);
  if (!targets.length) {
    if (defaults.length) targets = defaults;
    else { const consumed = new Set(edges.flatMap(e => [...e.explicit,...e.implicit,...e.order])); targets = edges.flatMap(e => e.outs.filter(o => !consumed.has(o))); if (!targets.length && edges.length) fail('Dependency cycle or no root targets'); }
  }
  targets = targets.map(norm);
  for (const t of targets) if (!nodes.has(t)) fail(`Unknown target ${t}`);
  const key = e => e.outs.join('\u0000');
  const stat = p => { try { return fs.statSync(path.resolve(cwd,p)).mtimeMs; } catch { return null; } };
  function binding(e, name) {
    const rule = rules.get(e.rule);
    function lookup(n, stack) {
      if (n === 'in') return e.explicit.join(' ');
      if (n === 'out') return e.outs.join(' ');
      let v = Object.hasOwn(e.vars,n) ? e.vars[n] : (rule && Object.hasOwn(rule.vars,n) ? rule.vars[n] : globals[n]);
      return v === undefined ? '' : expand(v, lookup, stack);
    }
    return lookup(name, [name]);
  }
  // Choose a state file only after accounting for every declared path and depfile.
  // Never overwrite an existing file unless it carries our own state envelope.
  const reserved = new Set([norm(manifest), ...edges.flatMap(e => [...e.outs, ...e.explicit, ...e.implicit, ...e.order])]);
  for (const e of edges) if (e.rule !== 'phony') { const d = binding(e, 'depfile'); if (d) reserved.add(norm(d)); }
  let statePath, state = Object.create(null);
  for (let i = 0; ; i++) {
    const name = `.rebuild-ninja-state${i ? '-' + i : ''}.json`;
    if (reserved.has(norm(name))) continue;
    const candidate = path.join(cwd, name);
    if (!fs.existsSync(candidate)) { statePath = candidate; break; }
    try {
      const saved = JSON.parse(fs.readFileSync(candidate, 'utf8'));
      if (saved?.format === 'rebuild-ninja-state-v1' && saved.entries && typeof saved.entries === 'object' && !Array.isArray(saved.entries)) {
        statePath = candidate; Object.assign(state, saved.entries); break;
      }
    } catch {}
  }
  const saveState = () => fs.writeFileSync(statePath, JSON.stringify({format:'rebuild-ninja-state-v1', entries:state}));
  function discovered(e) { const d = state[key(e)]?.deps; return Array.isArray(d) ? d.filter(x => typeof x === 'string').map(norm) : []; }
  const visiting = new Set(), visited = new Set(), ordered = [];
  function dependencies(e) { return [...new Set([...e.explicit, ...e.implicit, ...e.order, ...discovered(e)])]; }
  for (const t of targets) {
    const stack = [{edge:nodes.get(t), exit:false}];
    while (stack.length) {
      const {edge:e, exit} = stack.pop();
      if (exit) { visiting.delete(e); visited.add(e); ordered.push(e); continue; }
      if (visited.has(e)) continue;
      if (visiting.has(e)) fail(`Dependency cycle at ${e.outs[0]}`);
      visiting.add(e); stack.push({edge:e, exit:true});
      const declared = new Set([...e.explicit,...e.implicit,...e.order]);
      for (const p of dependencies(e).reverse()) {
        const producer = nodes.get(p);
        if (producer) stack.push({edge:producer, exit:false});
        else if (stat(p) === null && declared.has(p)) fail(`Missing input ${p}`);
      }
    }
  }
  let running = 0, queue = [], failed = false;
  async function acquire() { if (running >= jobs) await new Promise(resolve => queue.push(resolve)); running++; }
  function release() { running--; if (queue.length) queue.shift()(); }
  function run(command) { return new Promise((resolve,reject) => {
    const p = spawn(command, {cwd, shell:true, stdio:'inherit'});
    p.on('error', reject); p.on('close', code => code === 0 ? resolve() : reject(new Error(`Command failed: ${command}`)));
  }); }
  const promises = new Map();
  function build(e) {
    const promise = (async () => {
      const normal = [...e.explicit,...e.implicit,...discovered(e)];
      const all = [...new Set([...normal,...e.order])];
      const results = new Map();
      await Promise.all(all.map(async p => { const producer = nodes.get(p); if (producer) results.set(p, await promises.get(producer)); }));
      if (failed) throw new Error('Build stopped');
      if (e.rule === 'phony') {
        let dirty = false;
        let newest = Math.max(0, ...normal.map(p => Math.max(stat(p) ?? 0, (results.get(p)?.phony ? results.get(p).newest : 0))));
        dirty ||= normal.some(p => { const r = results.get(p); return r?.dirty || (r?.phony && r.inputless && stat(p) === null); });
        return {dirty, newest, phony:true, inputless:!all.length};
      }
      const command = binding(e,'command'); if (!command) fail(`Missing command for ${e.rule}`);
      const outputTimes = e.outs.map(stat), oldest = Math.min(...outputTimes.map(x => x ?? -Infinity));
      let dirty = outputTimes.some(x => x === null) || state[key(e)]?.command !== command;
      for (const p of normal) {
        const res = results.get(p), time = stat(p);
        if (res?.dirty || (res?.phony && res.inputless && time === null) || (time !== null && time > oldest) || (res?.phony && res.newest > oldest)) dirty = true;
        if (time === null && !nodes.has(p)) { if (!e.explicit.includes(p) && !e.implicit.includes(p) && discovered(e).includes(p)) dirty = true; else fail(`Missing input ${p}`); }
      }
      if (!dirty) return {dirty:false, newest:Math.max(0,...outputTimes)};
      if (dry) { console.log(command); return {dirty:true,newest:Date.now()}; }
      await acquire();
      try {
        if (failed) throw new Error('Build stopped');
        console.log(command);
        await run(command);
        const depfile = binding(e,'depfile'); let deps = [];
        if (depfile) {
          let data; try { data = fs.readFileSync(path.resolve(cwd,depfile),'utf8'); } catch { fail(`Missing depfile ${depfile}`); }
          const colon = data.indexOf(':'); if (colon < 0) fail(`Invalid depfile ${depfile}`);
          deps = data.slice(colon + 1).trim().split(/\s+/).filter(Boolean).map(norm);
        }
        state[key(e)] = {command, deps};
        saveState();
      } catch (err) { failed = true; delete state[key(e)]; saveState(); throw err; }
      finally { release(); }
      return {dirty:true, newest:Math.max(0,...e.outs.map(o => stat(o) ?? 0))};
    })();
    promises.set(e,promise); return promise;
  }
  for (const e of ordered) build(e);
  await Promise.all(targets.map(t => promises.get(nodes.get(t))));
} catch (err) { console.error(err.message || String(err)); process.exitCode = 1; }
