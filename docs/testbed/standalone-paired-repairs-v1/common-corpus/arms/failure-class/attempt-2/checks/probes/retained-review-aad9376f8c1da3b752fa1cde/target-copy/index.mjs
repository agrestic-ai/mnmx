#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';

try { await main(); } catch (e) { console.error(e.message || String(e)); process.exitCode = 1; }
async function main() {
  let file='build.ninja', jobs=1, dry=false, targets=[];
  const args=process.argv.slice(2);
  for(let i=0;i<args.length;i++) {
    const a=args[i];
    if(a==='-f') file=args[++i]; else if(a.startsWith('-f') && a.length>2) file=a.slice(2);
    else if(a==='-j') jobs=Number(args[++i]); else if(a.startsWith('-j') && a.length>2) jobs=Number(a.slice(2));
    else if(a==='-n') dry=true; else if(a.startsWith('-')) throw Error('Unknown option '+a); else targets.push(a);
  }
  if(!file || !Number.isInteger(jobs) || jobs<1) throw Error('Invalid arguments');
  const norm=s=>path.posix.normalize(s.replace(/^\.\//,''));
  const globals=Object.create(null), rules=new Map(), edges=[], outputMap=new Map(), defaults=[];
  let context=null;
  const expand=(str, lookup)=>str.replace(/\$\$|\$\{([^}]+)\}|\$([A-Za-z0-9_-]+)/g,(m,b,u)=>m==='$$'?'$':(lookup(b||u) ?? ''));
  const globalExpand=s=>expand(s,k=>globals[k]??'');
  for(const raw of fs.readFileSync(file,'utf8').split(/\r?\n/)) {
    if(!raw.trim() || /^\s*#/.test(raw)) continue;
    if(/^\s/.test(raw)) {
      const m=raw.trim().match(/^([\w-]+)\s*=\s*(.*)$/); if(!m || !context) throw Error('Invalid binding: '+raw);
      context[m[1]]=m[2]; continue;
    }
    context=null;
    let m;
    if((m=raw.match(/^rule\s+(\S+)\s*$/))) { context=Object.create(null); rules.set(m[1],context); }
    else if((m=raw.match(/^build\s+(.+?)\s*:\s*(\S+)(?:\s+(.*))?$/))) {
      const outs=globalExpand(m[1]).trim().split(/\s+/).map(norm);
      const parts=globalExpand(m[3]||'').trim().split(/\s+/).filter(Boolean); let mode=0, inputs=[[],[],[]];
      for(const p of parts) { if(p==='|') mode=1; else if(p==='||') mode=2; else inputs[mode].push(norm(p)); }
      const edge={outs,rule:m[2],inputs,vars:Object.create(null)}; context=edge.vars; edges.push(edge);
      for(const o of outs) { if(outputMap.has(o)) throw Error('Duplicate output '+o); outputMap.set(o,edge); }
    } else if((m=raw.match(/^default\s+(.+)$/))) defaults.push(...globalExpand(m[1]).trim().split(/\s+/).map(norm));
    else if((m=raw.match(/^([\w-]+)\s*=\s*(.*)$/))) globals[m[1]]=globalExpand(m[2]);
    else throw Error('Invalid manifest line: '+raw);
  }
  const key=e=>e.outs.join('\u0000');
  const resolve=(e,name,stack=new Set())=>{
    if(name==='in') return e.inputs[0].join(' '); if(name==='out') return e.outs.join(' ');
    if(stack.has(name)) return ''; stack.add(name);
    const v=Object.hasOwn(e.vars,name)?e.vars[name]:globals[name]??'';
    const result=expand(v,k=>resolve(e,k,stack)); stack.delete(name); return result;
  };
  const binding=(e,name)=>expand((rules.get(e.rule)||{})[name]||'',k=>resolve(e,k));
  let statePath='.ninja-rebuild-state.json';
  const manifestPaths=new Set([norm(file),...edges.flatMap(e=>[...e.outs,...e.inputs.flat(),...(binding(e,'depfile')?[norm(binding(e,'depfile'))]:[])])]);
  // State must not overwrite any declared path, including edge-expanded depfiles.
  while(true) {
    let owned=false;
    try { owned=JSON.parse(fs.readFileSync(statePath,'utf8')).format==='ninja-rebuild-state-v1'; } catch {}
    if(!manifestPaths.has(norm(statePath)) && (!fs.existsSync(statePath) || owned)) break;
    statePath += '.state';
  }
  let state=Object.create(null);
  try { const saved=JSON.parse(fs.readFileSync(statePath,'utf8')); if(saved.format==='ninja-rebuild-state-v1') Object.assign(state,saved.edges); } catch {}
  if(!targets.length) {
    targets=defaults.length?defaults:edges.flatMap(e=>e.outs).filter(o=>!edges.some(e=>e.inputs.flat().includes(o)));
    if(!targets.length && edges.length) throw Error('Dependency cycle or no root outputs');
  }
  targets=targets.map(norm);
  for(const t of targets) if(!outputMap.has(t)) throw Error('Unknown target '+t);
  const mtime=p=>{try{return fs.statSync(p).mtimeMs;}catch{return null;}};
  const depsFor=e=>Array.isArray(state[key(e)]?.deps)?state[key(e)].deps:[];
  // Validate the complete reachable graph before starting any commands.
  const visiting=new Set(), visited=new Set(), ordered=[];
  for (const target of targets) {
    const root=outputMap.get(target);
    if (visited.has(root)) continue;
    const stack=[{edge:root, exit:false}];
    while (stack.length) {
      const {edge:e, exit}=stack.pop();
      if (exit) { visiting.delete(e); visited.add(e); ordered.push(e); continue; }
      if (visited.has(e)) continue;
      if (visiting.has(e)) throw Error('Dependency cycle');
      if(e.rule!=='phony' && !rules.has(e.rule)) throw Error('Unknown rule '+e.rule);
      visiting.add(e);
      stack.push({edge:e, exit:true});
      const declared=e.inputs.flat();
      const dependencies=[...declared,...depsFor(e)];
      for(let i=dependencies.length-1;i>=0;i--) {
        const p=dependencies[i], producer=outputMap.get(p);
        if(producer) stack.push({edge:producer, exit:false});
        else if(mtime(p)===null && declared.includes(p)) throw Error('Missing input '+p);
      }
    }
  }
  let active=0, queue=[];
  async function acquire(){if(active>=jobs) await new Promise(r=>queue.push(r)); active++;}
  function release(){active--; if(queue.length) queue.shift()();}
  let failed=false; const pending=new Map();
  function build(e) {
    const promise=(async()=>{
      const normal=[...e.inputs[0],...e.inputs[1],...depsFor(e)], order=e.inputs[2];
      const all=[...new Set([...normal,...order])];
      const results=await Promise.all(all.map(async p=>{
        const dep=outputMap.get(p); if(dep) return [p,await pending.get(dep)];
        if(mtime(p)===null && e.inputs.flat().includes(p)) throw Error('Missing input '+p);
        return [p,{dirty:mtime(p)===null}];
      }));
      const resultMap=new Map(results);
      if(e.rule==='phony') {
        const missingInputless=!all.length && e.outs.some(o=>mtime(o)===null);
        return {dirty:missingInputless || normal.some(p=>resultMap.get(p)?.dirty), phony:true, time:Math.max(0,...e.outs.map(p=>mtime(p) ?? 0),...normal.map(p=>resultMap.get(p)?.time ?? mtime(p) ?? 0))};
      }
      const command=binding(e,'command'); if(!command) throw Error('Missing command for '+e.rule);
      const times=e.outs.map(mtime), oldest=times.some(x=>x===null)?null:Math.min(...times);
      let dirty=oldest===null || state[key(e)]?.command!==command;
      for(const p of normal) {
        const result=resultMap.get(p), time=result?.phony ? result.time : mtime(p);
        if(result?.dirty || (time!==null && oldest!==null && time>oldest) || (time===null && !outputMap.has(p))) dirty=true;
      }
      if(!dirty) return {dirty:false};
      if(dry) { console.log(command); return {dirty:true}; }
      await acquire();
      try {
        if(failed) throw Error('Build stopped after failure');
        const code=await new Promise((resolve,reject)=>{const child=spawn(command,{shell:true,stdio:'inherit',cwd:process.cwd()}); child.on('error',reject); child.on('close',resolve);});
        if(code!==0) {failed=true; throw Error('Command failed: '+command);}
        let deps=[]; const depfile=binding(e,'depfile');
        if(depfile && fs.existsSync(depfile)) {
          const content=fs.readFileSync(depfile,'utf8'); const colon=content.indexOf(':');
          if(colon>=0) deps=content.slice(colon+1).trim().split(/\s+/).filter(Boolean).map(norm);
        }
        state[key(e)]={command,deps};
        fs.writeFileSync(statePath,JSON.stringify({format:'ninja-rebuild-state-v1',edges:state}));
        return {dirty:true};
      } finally { release(); }
    })(); pending.set(e,promise); return promise;
  }
  for (const e of ordered) build(e);
  await Promise.all(targets.map(t=>pending.get(outputMap.get(t))));
}
