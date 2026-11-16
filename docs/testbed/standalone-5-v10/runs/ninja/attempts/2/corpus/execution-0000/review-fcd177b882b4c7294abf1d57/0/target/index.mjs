#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';

const cwd = process.cwd();
const norm = s => path.posix.normalize(s).replace(/^\.\//, '').replace(/\/$/, '') || '.';
const exists = p => { try { return fs.statSync(p); } catch (e) { if (e.code === 'ENOENT' || e.code === 'ENOTDIR') return null; throw e; } };
function fail(s) { throw new Error(s); }
let manifest = 'build.ninja', jobs = 1, dry = false, targets = [];
try {
  const args = process.argv.slice(2);
  for (let i=0; i<args.length; i++) {
    const a=args[i];
    if (a === '-f' || a === '-j') { if (++i >= args.length) fail(`Missing value for ${a}`); if (a === '-f') manifest=args[i]; else jobs=Number(args[i]); }
    else if (a.startsWith('-j') && a.length>2) jobs=Number(a.slice(2));
    else if (a.startsWith('-f') && a.length>2) manifest=a.slice(2);
    else if (a === '-n') dry=true;
    else if (a.startsWith('-')) fail(`Unknown option ${a}`);
    else targets.push(norm(a));
  }
  if (!Number.isInteger(jobs) || jobs < 1) fail('Invalid job count');
  const text=fs.readFileSync(manifest,'utf8').replace(/\r\n/g,'\n');
  const globals=Object.create(null), rules=new Map(), edges=[], outputs=new Map(), defaults=[];
  function subst(s, lookup) {
    return s.replace(/\$\{([^}]+)\}|\$([A-Za-z0-9_-]+)|\$\$/g, (m,a,b) => m==='$$'?'$':(lookup(a||b) ?? ''));
  }
  let context=null;
  for (const raw of text.split('\n')) {
    if (!raw.trim() || /^\s*#/.test(raw)) continue;
    const ind=/^[ \t]/.test(raw), line=raw.trim();
    const assignment=line.match(/^([A-Za-z0-9_-]+)\s*=\s*(.*)$/);
    if (ind) { if (!context || !assignment) fail(`Invalid binding: ${line}`); context[assignment[1]]=assignment[2]; continue; }
    context=null;
    if (assignment) { globals[assignment[1]]=subst(assignment[2], k=>globals[k]); continue; }
    let m;
    if ((m=line.match(/^rule\s+(\S+)\s*$/))) { context=Object.create(null); rules.set(m[1],context); continue; }
    if ((m=line.match(/^default\s+(.+)$/))) { defaults.push(...subst(m[1],k=>globals[k]).trim().split(/\s+/).map(norm)); continue; }
    if ((m=line.match(/^build\s+(.+?)\s*:\s*(\S+)(?:\s+(.*))?$/))) {
      const outs=subst(m[1],k=>globals[k]).trim().split(/\s+/).map(norm);
      const tokens=subst(m[3]||'',k=>globals[k]).trim().split(/\s+/).filter(Boolean);
      let mode='explicit'; const input=[], implicit=[], order=[];
      for (const t of tokens) { if(t==='|') mode='implicit'; else if(t==='||') mode='order'; else ({explicit:input,implicit,order})[mode].push(norm(t)); }
      const edge={outs,rule:m[2],input,implicit,order,vars:Object.create(null)}; edges.push(edge); context=edge.vars;
      for (const o of outs) { if(outputs.has(o)) fail(`Duplicate output ${o}`); outputs.set(o,edge); }
      continue;
    }
    fail(`Invalid manifest line: ${line}`);
  }
  for (const e of edges) if(e.rule!=='phony' && !rules.has(e.rule)) fail(`Unknown rule ${e.rule}`);
  // Reserve a state path only when it is not a manifest input, output, depfile,
  // or a pre-existing unrelated file. A signature identifies our own files.
  const occupied=new Set(edges.flatMap(e=>[...e.outs,...e.input,...e.implicit,...e.order]));
  for (const e of edges) {
    const raw=e.vars.depfile ?? rules.get(e.rule)?.depfile;
    if (raw) occupied.add(norm(subst(raw, k=>e.vars[k] ?? globals[k] ?? (k==='out'?e.outs.join(' '):k==='in'?e.input.join(' '):''))));
  }
  let stateFile, state=Object.create(null);
  for(let i=0;;i++) {
    const candidate=`.ninja-rebuild-log-${i}.json`;
    if(occupied.has(candidate)) continue;
    let parsed;
    try { parsed=JSON.parse(fs.readFileSync(candidate,'utf8')); } catch {}
    if(parsed?.signature==='reconstructed-ninja-state-v1' && parsed.records && typeof parsed.records==='object') {
      stateFile=path.join(cwd,candidate); state=Object.assign(Object.create(null),parsed.records); break;
    }
    if(!exists(candidate)) { stateFile=path.join(cwd,candidate); break; }
  }
  function saveState() { fs.writeFileSync(stateFile,JSON.stringify({signature:'reconstructed-ninja-state-v1',records:state})); }
  const key=e=>e.outs.join('\0');
  function value(e, name, seen=new Set()) {
    if(name==='in') return e.input.join(' ');
    if(name==='out') return e.outs.join(' ');
    if(seen.has(name)) return '';
    const raw=Object.hasOwn(e.vars,name)?e.vars[name]:Object.hasOwn(rules.get(e.rule)||{},name)?rules.get(e.rule)[name]:globals[name];
    if(raw===undefined) return '';
    const next=new Set(seen); next.add(name);
    return subst(raw,k=>value(e,k,next));
  }
  if (!targets.length) {
    if (defaults.length) targets=defaults;
    else { const consumed=new Set(edges.flatMap(e=>[...e.input,...e.implicit,...e.order])); targets=edges.flatMap(e=>e.outs.filter(o=>!consumed.has(o))); if(!targets.length && edges.length) fail('Dependency cycle or no root outputs'); }
  }
  for(const t of targets) if(!outputs.has(t)) fail(`Unknown target: ${t}`);
  // Validate the complete requested graph, including previously discovered dependencies.
  const marks=new Map();
  function discovered(e) { const d=state[key(e)]?.deps; return Array.isArray(d)?d.filter(x=>typeof x==='string').map(norm):[]; }
  const ordered=[];
  function dependencies(e) { return [...new Set([...e.input,...e.implicit,...e.order,...discovered(e)])]; }
  for(const target of targets) {
    const stack=[[outputs.get(target),false]];
    while(stack.length) {
      const [e,done]=stack.pop();
      if(done) { marks.set(e,2); ordered.push(e); continue; }
      if(marks.get(e)===2) continue;
      if(marks.get(e)===1) fail(`Dependency cycle at ${e.outs[0]}`);
      marks.set(e,1); stack.push([e,true]);
      const declared=new Set([...e.input,...e.implicit,...e.order]);
      for(const p of dependencies(e).reverse()) {
        const producer=outputs.get(p);
        if(producer) { if(marks.get(producer)===1) fail(`Dependency cycle at ${p}`); if(marks.get(producer)!==2) stack.push([producer,false]); }
        else if(!exists(p) && declared.has(p)) fail(`Missing input: ${p}`);
      }
    }
  }
  let active=0; const waiting=[];
  async function acquire() { if(active>=jobs) await new Promise(resolve=>waiting.push(resolve)); active++; }
  function release() { active--; if(waiting.length) waiting.shift()(); }
  let failed=false;
  function run(command) { return new Promise((resolve,reject)=>{ const child=spawn(command,{cwd,shell:true,stdio:'inherit'}); child.on('error',reject); child.on('close',code=>code===0?resolve():reject(new Error(`Command failed (${code}): ${command}`))); }); }
  const promises=new Map();
  function build(e) {
    const promise=(async()=>{
      const depPaths=[...new Set([...e.input,...e.implicit,...e.order,...discovered(e)])];
      const results=await Promise.all(depPaths.map(async p=>{ const producer=outputs.get(p); return [p,producer?await promises.get(producer):null]; }));
      const resultMap=new Map(results);
      if(e.rule==='phony') {
        const normal=[...e.input,...e.implicit];
        let time=-Infinity, changed=false, forced=false;
        for(const p of normal) {
          const r=resultMap.get(p), s=exists(p);
          time=Math.max(time,s?.mtimeMs ?? -Infinity,r?.times?.get(p) ?? -Infinity);
          changed ||= !!r?.changed;
          forced ||= !!r?.forces?.get(p);
        }
        const times=new Map();
        for(const o of e.outs) times.set(o,Math.max(time,exists(o)?.mtimeMs ?? -Infinity));
        const forces=new Map(e.outs.map(o=>[o, forced || (normal.length===0 && e.order.length===0 && !exists(o))]));
        return {changed, times, forces};
      }
      const command=value(e,'command'); if(!command) fail(`Missing command for ${e.rule}`);
      const stats=e.outs.map(exists); const oldest=stats.some(s=>!s)?-Infinity:Math.min(...stats.map(s=>s.mtimeMs));
      const record=state[key(e)];
      let dirty=stats.some(s=>!s) || !record || record.command!==command;
      for(const p of [...e.input,...e.implicit,...discovered(e)]) {
        const s=exists(p), r=resultMap.get(p);
        if(!s && !outputs.has(p)) { if(e.input.includes(p) || e.implicit.includes(p)) fail(`Missing input: ${p}`); dirty=true; }
        if((s?.mtimeMs ?? -Infinity)>oldest || (r?.times?.get(p) ?? -Infinity)>oldest || r?.changed || r?.forces?.get(p)) dirty=true;
      }
      if(dirty) {
        console.log(command);
        if(!dry) {
          delete state[key(e)]; saveState();
          await acquire();
          try { if(failed) fail('Build stopped'); await run(command); }
          catch(err) { failed=true; throw err; }
          finally { release(); }
          const depfile=value(e,'depfile'); let deps=[];
          if(depfile) {
            try { const content=fs.readFileSync(depfile,'utf8'); const colon=content.indexOf(':'); if(colon<0) fail(`Invalid depfile: ${depfile}`); deps=content.slice(colon+1).trim().split(/\s+/).filter(Boolean).map(norm); }
            catch(err) { if(err.code==='ENOENT') fail(`Missing depfile: ${depfile}`); throw err; }
          }
          state[key(e)]={command,deps};
          saveState();
        }
      }
      return {changed:dirty,times:new Map(e.outs.map(o=>[o,exists(o)?.mtimeMs ?? -Infinity]))};
    })();
    promises.set(e,promise); return promise;
  }
  for(const e of ordered) build(e);
  await Promise.all(targets.map(t=>promises.get(outputs.get(t))));
} catch(e) { console.error(`ninja: ${e.message}`); process.exitCode=1; }
