#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';

const cwd = process.cwd();
const norm = s => path.posix.normalize(s);
const exists = p => { try { return fs.statSync(p); } catch (e) { if (e.code === 'ENOENT' || e.code === 'ENOTDIR') return null; throw e; } };
function fail(s) { throw new Error(s); }
function expand(s, get) { return s.replace(/\$(?:\{([^}]+)\}|([A-Za-z0-9_-]+)|([$ :]))/g, (_, a, b, c) => c !== undefined ? c : (get(a || b) ?? '')); }
let manifest = 'build.ninja', jobs = 1, dry = false, targets = [];
try {
  const args = process.argv.slice(2);
  for (let i=0; i<args.length; i++) {
    const a=args[i];
    if (a==='-f') { if (!args[++i]) fail('Missing manifest'); manifest=args[i]; }
    else if (a.startsWith('-f') && a.length>2) manifest=a.slice(2);
    else if (a==='-j') { if (!args[++i]) fail('Missing job count'); jobs=Number(args[i]); }
    else if (a.startsWith('-j') && a.length>2) jobs=Number(a.slice(2));
    else if (a==='-n') dry=true;
    else if (a.startsWith('-')) fail(`Unknown option ${a}`);
    else targets.push(norm(a));
  }
  if (!Number.isInteger(jobs) || jobs<1) fail('Invalid job count');
  const lines=fs.readFileSync(manifest,'utf8').replace(/\r\n/g,'\n').split('\n');
  const globals=Object.create(null), rules=new Map(), outputs=new Map(), edges=[], defaults=[];
  let current=null;
  const globalExpand = s => expand(s, name => globals[name] || '');
  for (const line of lines) {
    if (!line.trim() || /^\s*#/.test(line)) continue;
    if (/^\s/.test(line)) {
      if (!current) fail('Unexpected indentation');
      const m=line.trim().match(/^([\w-]+)\s*=\s*(.*)$/); if (!m) fail('Invalid binding');
      current.bindings[m[1]]=m[2]; continue;
    }
    current=null;
    let m;
    if ((m=line.match(/^rule\s+(\S+)\s*$/))) { current={bindings:Object.create(null)}; rules.set(m[1],current); }
    else if ((m=line.match(/^build\s+(.+?):\s*(\S+)(?:\s+(.*))?$/))) {
      const outs=globalExpand(m[1]).trim().split(/\s+/).map(norm);
      const tokens=globalExpand(m[3]||'').trim().split(/\s+/).filter(Boolean);
      const ins=[], implicit=[], order=[]; let dest=ins;
      for (const t of tokens) { if(t==='|') dest=implicit; else if(t==='||') dest=order; else dest.push(norm(t)); }
      const edge={outs, rule:m[2], ins, implicit, order, bindings:Object.create(null), id:outs.join('|')};
      for (const o of outs) { if(outputs.has(o)) fail(`Duplicate output ${o}`); outputs.set(o,edge); }
      edges.push(edge); current=edge;
    } else if ((m=line.match(/^default\s+(.+)$/))) defaults.push(...globalExpand(m[1]).trim().split(/\s+/).map(norm));
    else if ((m=line.match(/^([\w-]+)\s*=\s*(.*)$/))) globals[m[1]]=globalExpand(m[2]);
    else fail(`Invalid manifest line: ${line}`);
  }
  if (!targets.length) {
    if (defaults.length) targets=defaults;
    else {
      const consumed=new Set(edges.flatMap(e=>[...e.ins,...e.implicit,...e.order]));
      targets=edges.flatMap(e=>e.outs.filter(o=>!consumed.has(o)));
      if (!targets.length && edges.length) fail('No root targets; dependency cycle');
    }
  }
  for (const t of targets) if (!outputs.has(t)) fail(`Unknown target ${t}`);
  let stateName='.ninja-rebuild-state.json';
  const graphPaths=new Set(edges.flatMap(e=>[...e.outs,...e.ins,...e.implicit,...e.order]));
  while (graphPaths.has(stateName)) stateName += '.state';
  const stateFile=path.join(cwd,stateName);
  let state=Object.create(null);
  try { const saved=JSON.parse(fs.readFileSync(stateFile,'utf8')); if (saved && typeof saved==='object' && !Array.isArray(saved)) Object.assign(state,saved); } catch {}
  let active=0, queue=[], failed=false;
  const acquire=()=>new Promise(resolve=>{ if(active<jobs) { active++; resolve(); } else queue.push(resolve); });
  const release=()=>{ active--; if(queue.length) { active++; queue.shift()(); } };
  const run=async command=>{ await acquire(); try { if(failed) throw new Error('Build stopped'); await new Promise((resolve,reject)=>{ const p=spawn(command,{shell:true,cwd,stdio:'inherit'}); p.on('error',reject); p.on('exit',(code,signal)=>code===0?resolve():reject(new Error(`Command failed (${signal||code}): ${command}`))); }); } finally { release(); } };
  function values(edge) {
    const rule=rules.get(edge.rule); if (!rule && edge.rule!=='phony') fail(`Unknown rule ${edge.rule}`);
    const lookup=(name, stack=[])=>{
      if(name==='in') return edge.ins.join(' '); if(name==='out') return edge.outs.join(' ');
      if(stack.includes(name)) return '';
      if(Object.hasOwn(edge.bindings,name)) return expand(edge.bindings[name], n=>lookup(n,[...stack,name]));
      return globals[name] || '';
    };
    const binding=name=> Object.hasOwn(edge.bindings,name) ? lookup(name) : expand(rule?.bindings[name]||'',n=>lookup(n));
    return {command:binding('command'), depfile:binding('depfile')};
  }
  // Validate the entire reachable graph before executing commands, including persisted depfiles.
  const marks=new Map();
  function deps(edge) { const saved=state[edge.id]; return [...edge.ins,...edge.implicit,...edge.order,...(Array.isArray(saved?.deps)?saved.deps:[])]; }
  function validate(edge) {
    if(marks.get(edge)===1) fail(`Dependency cycle at ${edge.outs[0]}`);
    if(marks.get(edge)===2) return;
    marks.set(edge,1); values(edge);
    for(const p of deps(edge)) { const producer=outputs.get(p); if(producer) validate(producer); else if(!exists(p)) fail(`Missing input ${p}`); }
    marks.set(edge,2);
  }
  targets.forEach(t=>validate(outputs.get(t)));
  const pending=new Map();
  function build(edge) {
    if(pending.has(edge)) return pending.get(edge);
    const promise=(async()=>{
      const all=deps(edge), unique=[...new Set(all.map(p=>outputs.get(p)).filter(Boolean))];
      const results=await Promise.all(unique.map(build));
      const resultMap=new Map(unique.map((e,i)=>[e,results[i]]));
      if(failed) throw new Error('Build stopped');
      const relevant=[...edge.ins,...edge.implicit,...(Array.isArray(state[edge.id]?.deps)?state[edge.id].deps:[])];
      if(edge.rule==='phony') {
        const stats=edge.outs.map(exists); const inputless=!relevant.length && !edge.order.length;
        const changed=(inputless && stats.some(s=>!s)) || relevant.some(p=>resultMap.get(outputs.get(p))?.changed);
        const times=relevant.map(p=>outputs.get(p)?.rule==='phony' ? (resultMap.get(outputs.get(p))?.mtime ?? 0) : (exists(p)?.mtimeMs ?? 0));
        return {changed,mtime:Math.max(0,...times,...stats.map(s=>s?.mtimeMs||0))};
      }
      const {command,depfile}=values(edge); if(!command) fail(`Missing command for ${edge.rule}`);
      const outStats=edge.outs.map(exists), oldest=Math.min(...outStats.map(s=>s?.mtimeMs ?? -Infinity));
      let dirty=outStats.some(s=>!s) || state[edge.id]?.command!==command;
      for(const p of relevant) {
        const prod=outputs.get(p), res=resultMap.get(prod), stat=exists(p);
        if(!prod && !stat) fail(`Missing input ${p}`);
        if(res?.changed || (prod?.rule==='phony' ? (res?.mtime ?? 0) : (stat?.mtimeMs ?? 0))>oldest) dirty=true;
      }
      if(dirty) {
        if(dry) console.log(command);
        else {
          try { await run(command); } catch(e) { failed=true; throw e; }
          let discovered=[];
          if(depfile) {
            let contents; try { contents=fs.readFileSync(depfile,'utf8'); } catch { fail(`Missing depfile ${depfile}`); }
            const colon=contents.indexOf(':'); if(colon<0) fail(`Invalid depfile ${depfile}`);
            discovered=contents.slice(colon+1).trim().split(/\s+/).filter(Boolean).map(norm);
          }
          state[edge.id]={command,deps:discovered};
          fs.writeFileSync(stateFile,JSON.stringify(state));
        }
      }
      return {changed:dirty,mtime:Math.max(0,...edge.outs.map(o=>exists(o)?.mtimeMs||0))};
    })();
    pending.set(edge,promise); return promise;
  }
  await Promise.all(targets.map(t=>build(outputs.get(t))));
} catch(e) { console.error(e.message || String(e)); process.exitCode=1; }
