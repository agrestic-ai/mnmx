#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {createHash} from 'node:crypto';

const cwd = process.cwd();
const norm = s => path.posix.normalize(s);
const exists = p => { try { return fs.statSync(p); } catch(e) { if(e.code === 'ENOENT' || e.code === 'ENOTDIR') return null; throw e; } };
function fail(s) { throw new Error(s); }
let manifest = 'build.ninja', jobs = 1, dry = false, targets = [];
try {
  const args = process.argv.slice(2);
  for(let i=0;i<args.length;i++) {
    const a=args[i];
    if(a==='-f') { if(!args[++i]) fail('missing manifest'); manifest=args[i]; }
    else if(a.startsWith('-f') && a.length>2) manifest=a.slice(2);
    else if(a==='-j') { jobs=Number(args[++i]); if(!Number.isInteger(jobs)||jobs<1) fail('invalid jobs'); }
    else if(a.startsWith('-j') && a.length>2) { jobs=Number(a.slice(2)); if(!Number.isInteger(jobs)||jobs<1) fail('invalid jobs'); }
    else if(a==='-n') dry=true;
    else if(a.startsWith('-')) fail('unknown option '+a);
    else targets.push(norm(a));
  }
  const globals=Object.create(null), rules=Object.create(null), edges=[], outputs=new Map(), defaults=[];
  const expand=(s, lookup, stack=[]) => s.replace(/\$(\$|\{([^}]+)\}|([A-Za-z0-9_-]+))/g, (_,all,braced,bare) => {
    if(all==='$') return '$';
    const key=braced??bare;
    if(stack.includes(key)) return '';
    const val=lookup(key);
    return val == null ? '' : expand(String(val),lookup,[...stack,key]);
  });
  const globalExpand=s=>expand(s,k=>globals[k]);
  let current=null;
  const lines=fs.readFileSync(manifest,'utf8').replace(/\r\n/g,'\n').split('\n');
  for(const raw of lines) {
    if(!raw.trim() || /^\s*#/.test(raw)) continue;
    if(/^\s/.test(raw)) {
      const m=raw.trim().match(/^([\w-]+)\s*=\s*(.*)$/);
      if(!m || !current) fail('invalid binding: '+raw);
      current[m[1]]=m[2]; continue;
    }
    current=null;
    let m;
    if((m=raw.match(/^rule\s+(\S+)\s*$/))) { current=rules[m[1]]=Object.create(null); continue; }
    if((m=raw.match(/^build\s+(.+?):\s*(\S+)(?:\s+(.*))?$/))) {
      const outs=globalExpand(m[1]).trim().split(/\s+/).map(norm);
      const tokens=globalExpand(m[3]||'').trim().split(/\s+/).filter(Boolean);
      const explicit=[], implicit=[], order=[]; let dest=explicit;
      for(const t of tokens) { if(t==='|') dest=implicit; else if(t==='||') dest=order; else dest.push(norm(t)); }
      const edge={outs,rule:m[2],explicit,implicit,order,vars:Object.create(null),id:outs[0]};
      for(const o of outs) { if(outputs.has(o)) fail('duplicate output '+o); outputs.set(o,edge); }
      edges.push(edge); current=edge.vars; continue;
    }
    if((m=raw.match(/^default\s+(.+)$/))) { defaults.push(...globalExpand(m[1]).trim().split(/\s+/).map(norm)); continue; }
    if((m=raw.match(/^([\w-]+)\s*=\s*(.*)$/))) { globals[m[1]]=globalExpand(m[2]); continue; }
    fail('invalid manifest line: '+raw);
  }
  for(const e of edges) if(e.rule!=='phony' && !rules[e.rule]) fail('unknown rule '+e.rule);
  const binding=(e,name)=> {
    const rule=rules[e.rule]||{};
    const lookup=k=> k==='in' ? e.explicit.join(' ') : k==='out' ? e.outs.join(' ') : Object.hasOwn(e.vars,k) ? e.vars[k] : globals[k];
    return expand(rule[name]??'',lookup);
  };
  for(const e of edges) { e.command=binding(e,'command'); e.depfile=binding(e,'depfile'); }
  // Keep state out of every declared build path, and never overwrite an existing
  // file unless it is recognizably our own state for this manifest.
  const reserved=new Set([norm(manifest), ...edges.flatMap(e=>[...e.outs,...e.explicit,...e.implicit,...e.order,...(e.depfile?[norm(e.depfile)]:[])])]);
  const identity=createHash('sha256').update(path.resolve(manifest)).digest('hex');
  let statePath, state=Object.create(null);
  for(let i=0;;i++) {
    const candidate='.ninja-rebuild-'+identity.slice(0,16)+(i?'-'+i:'')+'.json';
    if(reserved.has(candidate)) continue;
    let parsed;
    try { parsed=JSON.parse(fs.readFileSync(candidate,'utf8')); } catch(err) { if(err.code==='ENOENT') { statePath=candidate; break; } if(err instanceof SyntaxError || err.code==='EISDIR') continue; throw err; }
    if(parsed && parsed.format==='standalone-ninja-state-v1' && parsed.identity===identity && parsed.entries && typeof parsed.entries==='object' && !Array.isArray(parsed.entries)) {
      statePath=candidate; Object.assign(state,parsed.entries); break;
    }
  }
  const saveState=()=>fs.writeFileSync(statePath,JSON.stringify({format:'standalone-ninja-state-v1',identity,entries:state}));
  for(const e of edges) {
    e.old=Object.hasOwn(state,e.id)?state[e.id]:{};
    e.discovered=Array.isArray(e.old.deps)?e.old.deps.map(norm):[];
  }
  if(!targets.length) {
    if(defaults.length) targets=defaults;
    else { const consumed=new Set(edges.flatMap(e=>[...e.explicit,...e.implicit,...e.order])); targets=edges.flatMap(e=>e.outs).filter(o=>!consumed.has(o)); if(!targets.length && edges.length) fail('dependency cycle or no root outputs'); }
  }
  for(const t of targets) if(!outputs.has(t)) fail('unknown target: '+t);
  let active=0, waiters=[];
  async function acquire() { if(active>=jobs) await new Promise(resolve=>waiters.push(resolve)); active++; }
  function release() { active--; if(waiters.length) waiters.shift()(); }
  let failed=false;
  const promises=new Map(), visiting=new Set();
  // Validate cycles separately, before starting commands.
  const visited=new Set();
  function validate(e) {
    if(visiting.has(e)) fail('dependency cycle involving '+e.id);
    if(visited.has(e)) return;
    visiting.add(e);
    for(const p of [...e.explicit,...e.implicit,...e.order,...e.discovered]) {
      const producer=outputs.get(p);
      if(producer) validate(producer);
      else if(!exists(p)) fail('missing input: '+p);
    }
    visiting.delete(e); visited.add(e);
  }
  for(const t of targets) validate(outputs.get(t));
  async function build(e) {
    if(promises.has(e)) return promises.get(e);
    const task=(async()=>{
      const dependencies=[...new Set([...e.explicit,...e.implicit,...e.order,...e.discovered])];
      const results=await Promise.all(dependencies.map(async p=>{
        const prod=outputs.get(p); return [p,prod ? await build(prod) : null];
      }));
      const resultMap=new Map(results);
      if(failed) throw new Error('build stopped');
      const outStats=e.outs.map(exists);
      const missing=outStats.some(s=>!s);
      const oldest=missing ? -Infinity : Math.min(...outStats.map(s=>s.mtimeMs));
      const relevant=[...e.explicit,...e.implicit,...e.discovered];
      let changed=missing;
      if(e.rule==='phony') {
        let dirty=e.explicit.length+e.implicit.length+e.order.length===0 && missing;
        let mtime=outStats.reduce((v,s)=>Math.max(v,s?.mtimeMs??-Infinity),-Infinity);
        for(const p of [...e.explicit,...e.implicit]) { const r=resultMap.get(p); if(r?.changed) dirty=true; mtime=Math.max(mtime,exists(p)?.mtimeMs??-Infinity,r?.mtime??-Infinity); }
        return {changed:dirty, phony:true, mtime};
      }
      for(const p of relevant) {
        const r=resultMap.get(p), st=exists(p);
        if(r?.changed || (st && st.mtimeMs>oldest) || (r?.mtime??-Infinity)>oldest) changed=true;
        if(!st && !outputs.has(p)) fail('missing input: '+p);
      }
      if(e.old.command!==e.command) changed=true;
      if(!changed) return {changed:false};
      if(dry) { console.log(e.command); return {changed:true}; }
      await acquire();
      try {
        if(failed) throw new Error('build stopped');
        delete state[e.id];
        saveState();
        const code=await new Promise((resolve,reject)=>{
          const child=spawn(e.command,{shell:true,cwd,stdio:'inherit'});
          child.on('error',reject); child.on('close',(code,signal)=>resolve(signal ? 1 : code));
        });
        if(code!==0) { failed=true; throw new Error('command failed: '+e.command); }
        let deps=[];
        if(e.depfile) {
          let text; try { text=fs.readFileSync(e.depfile,'utf8'); } catch { throw new Error('missing depfile: '+e.depfile); }
          const colon=text.indexOf(':'); if(colon<0) fail('invalid depfile: '+e.depfile);
          deps=text.slice(colon+1).trim().split(/\s+/).filter(Boolean).map(norm);
        }
        state[e.id]={command:e.command,deps};
        saveState();
        return {changed:true};
      } catch(err) { failed=true; throw err; } finally { release(); }
    })();
    promises.set(e,task); return task;
  }
  await Promise.all(targets.map(t=>build(outputs.get(t))));
} catch(e) { console.error('ninja: '+e.message); process.exitCode=1; }
