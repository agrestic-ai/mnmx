#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';

const cwd=process.cwd();
const norm=s=>path.posix.normalize(s).replace(/^\.\//,'').replace(/\/$/,'') || '.';
let manifest='build.ninja', jobs=1, dry=false, targets=[];
try {
 for(let i=0;i<process.argv.slice(2).length;i++) { const a=process.argv.slice(2); let x=a[i]; if(x==='-f') {if(!a[++i]) throw Error('missing manifest'); manifest=a[i]} else if(x==='-j') {jobs=Number(a[++i]); if(!Number.isInteger(jobs)||jobs<1) throw Error('invalid jobs')} else if(x==='-n') dry=true; else if(x.startsWith('-j')&&x.length>2) {jobs=Number(x.slice(2)); if(!Number.isInteger(jobs)||jobs<1) throw Error('invalid jobs')} else if(x.startsWith('-f')&&x.length>2) manifest=x.slice(2); else if(x.startsWith('-')) throw Error(`unknown option ${x}`); else targets.push(norm(x)); }
 const lines=fs.readFileSync(manifest,'utf8').split(/\r?\n/);
 const globals=Object.create(null),rules=new Map(),edges=[],outputs=new Map(),defaults=[];
 const expand=(str,lookup)=>String(str??'').replace(/\$(?:\{([^}]+)\}|([A-Za-z0-9_-]+)|(.))/g,(_,a,b,c)=>a||b ? (lookup(a||b)??'') : c==='$'?'$':c===' ' ? ' ' : c===':'?':' : c??'');
 const globalExpand=s=>expand(s,k=>globals[k]??'');
 let current=null;
 for(const raw of lines) {
  if(!raw.trim()||/^\s*#/.test(raw)) continue;
  if(/^\s/.test(raw)) {let m=raw.trim().match(/^([^\s=]+)\s*=\s*(.*)$/); if(!m||!current) throw Error('invalid binding'); current[m[1]]=m[2]; continue;}
  let m;
  if((m=raw.match(/^rule\s+(\S+)\s*$/))) {current=Object.create(null); rules.set(m[1],current);}
  else if((m=raw.match(/^build\s+(.+?):\s*(\S+)(?:\s+(.*))?$/))) {
   const outs=globalExpand(m[1]).trim().split(/\s+/).map(norm); const parts=globalExpand(m[3]||'').trim().split(/\s+/).filter(Boolean); let mode=0,ins=[[],[],[]]; for(const p of parts) {if(p==='|') mode=1; else if(p==='||') mode=2; else ins[mode].push(norm(p));}
   const e={outs,rule:m[2],explicit:ins[0],implicit:ins[1],order:ins[2],vars:Object.create(null),id:outs.join('|')}; edges.push(e); for(const o of outs) {if(outputs.has(o)) throw Error(`duplicate output ${o}`); outputs.set(o,e)} current=e.vars;
  } else if((m=raw.match(/^default\s+(.+)$/))) {defaults.push(...globalExpand(m[1]).trim().split(/\s+/).map(norm)); current=null;}
  else if((m=raw.match(/^([^\s=]+)\s*=\s*(.*)$/))) {globals[m[1]]=globalExpand(m[2]); current=null;}
  else throw Error(`invalid manifest line: ${raw}`);
 }
 let state=Object.create(null), stateFile; 
 const stat=p=>{try{return fs.statSync(p)}catch{return null}};
 const lookupFor=e=>{const rule=rules.get(e.rule)||{}; const resolving=new Set(); const get=k=>{if(k==='in') return e.explicit.join(' '); if(k==='out') return e.outs.join(' '); if(resolving.has(k)) return ''; let v=Object.hasOwn(e.vars,k)?e.vars[k]:Object.hasOwn(rule,k)?rule[k]:globals[k]??''; resolving.add(k); let result=expand(v,get); resolving.delete(k); return result}; return get};
 for(const e of edges) if(e.rule!=='phony'&&!rules.has(e.rule)) throw Error(`unknown rule ${e.rule}`);
 // Reserve a private state file only when it does not overlap any manifest path or depfile.
 const occupied=new Set([norm(manifest)]);
 for(const e of edges) {
  for(const p of [...e.outs,...e.explicit,...e.implicit,...e.order]) occupied.add(norm(p));
  const dep=lookupFor(e)('depfile'); if(dep) occupied.add(norm(dep));
 }
 const marker='ninja-reconstruction-state-v1';
 for(let i=0;;i++) {
  const name=`.ninja-reconstruction-${i}.json`;
  if(occupied.has(name)) continue;
  const candidate=path.join(cwd,name);
  try {
   const parsed=JSON.parse(fs.readFileSync(candidate,'utf8'));
   if(parsed.magic!==marker || !parsed.entries || typeof parsed.entries!=='object') continue;
   state=Object.assign(Object.create(null),parsed.entries); stateFile=candidate; break;
  } catch(err) {
   if(err.code==='ENOENT') {stateFile=candidate; break;}
  }
 }
 const saveState=()=>fs.writeFileSync(stateFile,JSON.stringify({magic:marker,entries:state}));

 if(!targets.length) {if(defaults.length) targets=defaults; else {let used=new Set(); for(const e of edges) for(const x of [...e.explicit,...e.implicit,...e.order]) used.add(x); targets=edges.flatMap(e=>e.outs.filter(o=>!used.has(o))); if(!targets.length&&edges.length) throw Error('cycle or no root outputs');}}
 for(const t of targets) if(!outputs.has(t)) throw Error(`unknown target ${t}`);
 let active=0, queue=[]; const acquire=()=>new Promise(resolve=>{if(active<jobs){active++;resolve()}else queue.push(resolve)}); const release=()=>{active--; if(queue.length){active++;queue.shift()()}};
 let failed=false;
 const promises=new Map(),visiting=new Set();
 function depsFor(e){let prev=state[e.id]; return [...e.explicit,...e.implicit,...e.order,...(Array.isArray(prev?.deps)?prev.deps:[])];}
 // Iterative postorder avoids overflowing the JavaScript stack on deep graphs.
 const order=[], marks=new Map();
 for(const t of targets) {
  const stack=[[outputs.get(t),false]];
  while(stack.length) {
   const [e,done]=stack.pop();
   if(done) {marks.set(e,2); order.push(e); continue;}
   if(marks.get(e)===2) continue;
   if(marks.get(e)===1) throw Error('dependency cycle');
   marks.set(e,1); stack.push([e,true]);
   const deps=depsFor(e);
   for(let i=deps.length-1;i>=0;i--) {
    const p=deps[i], producer=outputs.get(p);
    if(producer) {if(marks.get(producer)===1) throw Error('dependency cycle'); if(marks.get(producer)!==2) stack.push([producer,false]);}
    else if(!stat(p)) throw Error(`missing input ${p}`);
   }
  }
 }
 function build(e) {
  if(promises.has(e)) return promises.get(e);
  const promise=(async()=>{
   const deps=depsFor(e); const results=await Promise.all(deps.map(async p=>outputs.has(p)?promises.get(outputs.get(p)):null));
   if(failed) throw Error('build stopped');
   const get=lookupFor(e), command=get('command'), prev=state[e.id];
   const outStats=e.outs.map(stat); const missing=outStats.some(x=>!x); const oldest=missing?0:Math.min(...outStats.map(x=>x.mtimeMs));
   const regular=[...e.explicit,...e.implicit,...(Array.isArray(prev?.deps)?prev.deps:[])];
   let dirty=missing || regular.some(p=>{const s=stat(p); return s && s.mtimeMs>oldest});
   for(let i=0;i<deps.length;i++) if(regular.includes(deps[i]) && (results[i]?.changed || (results[i]?.mtime ?? 0)>oldest)) dirty=true;
   if(e.rule==='phony') {const force=deps.length===0 && missing; return {changed:force || regular.some(p=>results[deps.indexOf(p)]?.changed), mtime:Math.max(0,...regular.map(p=>Math.max(stat(p)?.mtimeMs??0,results[deps.indexOf(p)]?.mtime??0))), phony:true};}
   if(!prev || prev.command!==command) dirty=true;
   if(!dirty) return {changed:false};
   if(dry) {console.log(command); return {changed:true};}
   await acquire(); if(failed){release();throw Error('build stopped')}
   delete state[e.id]; saveState();
   console.log(command);
   const code=await new Promise((resolve,reject)=>{const child=spawn(command,{shell:true,cwd,stdio:'inherit'});child.on('error',reject);child.on('close',resolve)}).finally(release);
   if(code!==0){failed=true;throw Error(`command failed (${code})`)}
   let discovered=[]; const depfile=get('depfile'); if(depfile) {let content; try {content=fs.readFileSync(depfile,'utf8')} catch {throw Error(`missing depfile ${depfile}`)} let colon=content.indexOf(':'); if(colon<0) throw Error(`invalid depfile ${depfile}`); discovered=content.slice(colon+1).trim().split(/\s+/).filter(Boolean).map(norm);}
   state[e.id]={command,deps:discovered}; saveState(); return {changed:true};
  })(); promises.set(e,promise); return promise;
 }
 for(const e of order) build(e);
 await Promise.all(order.map(e=>promises.get(e)));
} catch(e) {console.error(`ninja: ${e.message}`); process.exitCode=1;}
