#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';

const cwd = process.cwd();
const norm = s => path.posix.normalize(s).replace(/^\.\//, '');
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
  const globals={}, rules=new Map(), edges=[], outputs=new Map(), defaults=[];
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
    if ((m=line.match(/^rule\s+(\S+)\s*$/))) { context={}; rules.set(m[1],context); continue; }
    if ((m=line.match(/^default\s+(.+)$/))) { defaults.push(...subst(m[1],k=>globals[k]).trim().split(/\s+/).map(norm)); continue; }
    if ((m=line.match(/^build\s+(.+?)\s*:\s*(\S+)(?:\s+(.*))?$/))) {
      const outs=subst(m[1],k=>globals[k]).trim().split(/\s+/).map(norm);
      const tokens=subst(m[3]||'',k=>globals[k]).trim().split(/\s+/).filter(Boolean);
      let mode='explicit'; const input=[], implicit=[], order=[];
      for (const t of tokens) { if(t==='|') mode='implicit'; else if(t==='||') mode='order'; else ({explicit:input,implicit,order})[mode].push(norm(t)); }
      const edge={outs,rule:m[2],input,implicit,order,vars:{}}; edges.push(edge); context=edge.vars;
      for (const o of outs) { if(outputs.has(o)) fail(`Duplicate output ${o}`); outputs.set(o,edge); }
      continue;
    }
    fail(`Invalid manifest line: ${line}`);
  }
  for (const e of edges) if(e.rule!=='phony' && !rules.has(e.rule)) fail(`Unknown rule ${e.rule}`);
  const stateFile=path.join(cwd,'.ninja-rebuild-state.json');
  let state={}; try { state=JSON.parse(fs.readFileSync(stateFile,'utf8')); } catch {}
  if (!state || typeof state!=='object') state={};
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
  function validate(e) {
    if(marks.get(e)===1) fail(`Dependency cycle at ${e.outs[0]}`);
    if(marks.get(e)===2) return;
    marks.set(e,1);
    for(const p of [...e.input,...e.implicit,...e.order,...discovered(e)]) {
      const producer=outputs.get(p);
      if(producer) validate(producer);
      else if(!exists(p) && !discovered(e).includes(p)) fail(`Missing input: ${p}`);
    }
    marks.set(e,2);
  }
  targets.forEach(t=>validate(outputs.get(t)));
  let active=0; const waiting=[];
  async function acquire() { if(active>=jobs) await new Promise(resolve=>waiting.push(resolve)); active++; }
  function release() { active--; if(waiting.length) waiting.shift()(); }
  let failed=false;
  function run(command) { return new Promise((resolve,reject)=>{ const child=spawn(command,{cwd,shell:true,stdio:'inherit'}); child.on('error',reject); child.on('close',code=>code===0?resolve():reject(new Error(`Command failed (${code}): ${command}`))); }); }
  const promises=new Map();
  function build(e) {
    if(promises.has(e)) return promises.get(e);
    const promise=(async()=>{
      const depPaths=[...new Set([...e.input,...e.implicit,...e.order,...discovered(e)])];
      const results=await Promise.all(depPaths.map(async p=>{ const producer=outputs.get(p); return [p,producer?await build(producer):null]; }));
      const resultMap=new Map(results);
      if(e.rule==='phony') {
        const missing=e.outs.some(o=>!exists(o));
        const dirty=(e.input.length+e.implicit.length===0 && missing) || [...e.input,...e.implicit].some(p=>resultMap.get(p)?.changed);
        let time=0; for(const p of [...e.input,...e.implicit]) time=Math.max(time,exists(p)?.mtimeMs||0,resultMap.get(p)?.time||0);
        for(const o of e.outs) time=Math.max(time,exists(o)?.mtimeMs||0);
        return {changed:dirty,time};
      }
      const command=value(e,'command'); if(!command) fail(`Missing command for ${e.rule}`);
      const stats=e.outs.map(exists); const oldest=stats.some(s=>!s)?0:Math.min(...stats.map(s=>s.mtimeMs));
      const record=state[key(e)];
      let dirty=!oldest || !record || record.command!==command;
      for(const p of [...e.input,...e.implicit,...discovered(e)]) {
        const s=exists(p), r=resultMap.get(p);
        if(!s && !outputs.has(p)) { if(discovered(e).includes(p)) dirty=true; else fail(`Missing input: ${p}`); }
        if((s?.mtimeMs||0)>oldest || (r?.time||0)>oldest || r?.changed) dirty=true;
      }
      if(dirty) {
        console.log(command);
        if(!dry) {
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
          fs.writeFileSync(stateFile,JSON.stringify(state));
        }
      }
      return {changed:dirty,time:Math.max(0,...e.outs.map(o=>exists(o)?.mtimeMs||0))};
    })();
    promises.set(e,promise); return promise;
  }
  await Promise.all(targets.map(t=>build(outputs.get(t))));
} catch(e) { console.error(`ninja: ${e.message}`); process.exitCode=1; }
