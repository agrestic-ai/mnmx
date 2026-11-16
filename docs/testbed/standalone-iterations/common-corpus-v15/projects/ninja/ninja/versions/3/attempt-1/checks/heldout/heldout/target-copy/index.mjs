#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';

const cwd=process.cwd();
let file='build.ninja', jobs=1, dry=false, targets=[];
try {
 for(let i=2;i<process.argv.length;i++) {let a=process.argv[i]; if(a==='-f') file=process.argv[++i]; else if(a==='-j') jobs=Number(process.argv[++i]); else if(a==='-n') dry=true; else if(a.startsWith('-')) throw Error(`unknown option ${a}`); else targets.push(a);}
 if(!file || !Number.isInteger(jobs)||jobs<1) throw Error('invalid options');
 const norm=s=>{const n=path.posix.normalize(s); return n.length>1 ? n.replace(/\/$/,'') : n;};
 const globals=Object.create(null), rules=new Map(), edges=[], producers=new Map(), defaults=[];
 const expand=(s, lookup)=>String(s??'').replace(/\$(?:\{([^}]+)\}|([A-Za-z0-9_-]+)|([ $:]))/g,(_,a,b,c)=>c!==undefined?c:(lookup(a||b)??''));
 let current=null;
 for(const raw of fs.readFileSync(file,'utf8').split(/\r?\n/)) {
  if(!raw.trim() || raw.trimStart().startsWith('#')) continue;
  const ind=/^\s/.test(raw), line=raw.trim();
  const assignment=line.match(/^([\w-]+)\s*=\s*(.*)$/);
  if(ind) {if(assignment && current) current[assignment[1]]=assignment[2]; continue;}
  current=null;
  if(assignment) {globals[assignment[1]]=expand(assignment[2],n=>globals[n]); continue;}
  if(line.startsWith('rule ')) {const name=line.slice(5).trim(); current=Object.create(null); rules.set(name,current); continue;}
  if(line.startsWith('default ')) {defaults.push(...line.slice(8).trim().split(/\s+/).map(x=>norm(expand(x,n=>globals[n])))); continue;}
  if(line.startsWith('build ')) {
   const m=line.match(/^build\s+(.+?):\s*(\S+)(?:\s+(.*))?$/); if(!m) throw Error(`invalid build: ${line}`);
   const outs=expand(m[1],n=>globals[n]).trim().split(/\s+/).map(norm);
   let mode='explicit', ins=[], implicit=[], order=[];
   const input=expand(m[3]||'',n=>globals[n]).trim();
   for(const token of input?input.split(/\s+/):[]) {if(token==='|') mode='implicit'; else if(token==='||') mode='order'; else (mode==='explicit'?ins:mode==='implicit'?implicit:order).push(norm(token));}
   const e={outs,rule:m[2],ins,implicit,order,vars:Object.create(null),id:outs.join('\u0000')}; edges.push(e); current=e.vars;
   for(const out of outs) {if(producers.has(out)) throw Error(`duplicate output ${out}`); producers.set(out,e);} continue;
  }
  throw Error(`invalid manifest line: ${line}`);
 }
 for(const e of edges) if(e.rule!=='phony'&&!rules.has(e.rule)) throw Error(`unknown rule ${e.rule}`);
 const stateFile=path.join(cwd,'.rebuild-state.json'); let state=Object.create(null); try {state=Object.assign(Object.create(null),JSON.parse(fs.readFileSync(stateFile,'utf8')));} catch {}
 const getBindings=e=>{
  const rule=rules.get(e.rule)||{}; const visiting=new Set();
  const lookup=n=>{if(n==='in') return e.ins.join(' '); if(n==='out') return e.outs.join(' '); if(visiting.has(n)) return ''; if(Object.hasOwn(e.vars,n)) {visiting.add(n); let v=expand(e.vars[n],lookup); visiting.delete(n); return v;} return globals[n]??'';};
  return {command:expand(rule.command||'',lookup),depfile:expand(rule.depfile||'',lookup),description:expand(rule.description||'',lookup)};
 };
 const stat=p=>{try{return fs.statSync(p).mtimeMs;}catch(err){if(err.code==='ENOENT'||err.code==='ENOTDIR') return null; throw err;}};
 let active=0, queue=[]; const acquire=()=>new Promise(resolve=>{if(active<jobs){active++;resolve();} else queue.push(resolve);}); const release=()=>{active--;if(queue.length){active++;queue.shift()();}};
 let failure=false;
 const run=async cmd=>{await acquire(); try {if(failure) throw Error('build stopped'); await new Promise((resolve,reject)=>{const child=spawn(cmd,{cwd,shell:true,stdio:'inherit'});child.on('error',reject);child.on('exit',(code,signal)=>code===0?resolve():reject(Error(`command failed (${signal||code}): ${cmd}`)));});} finally {release();}};
 const memo=new Map();
 const dependencies=e=>[...new Set([...e.ins,...e.implicit,...e.order,...(state[e.id]?.deps||[])])];
 // Iterative postorder avoids consuming the JavaScript call stack for deep graphs.
 const sorted=[], marks=new Map();
 const validate=root=>{const stack=[[root,false]]; while(stack.length) {const [e,finish]=stack.pop(); if(finish) {marks.set(e,2);sorted.push(e);continue;} if(marks.get(e)===2) continue; if(marks.get(e)===1) throw Error(`dependency cycle at ${e.outs[0]}`); marks.set(e,1); stack.push([e,true]); const declared=new Set([...e.ins,...e.implicit,...e.order]); const deps=dependencies(e); for(let i=deps.length-1;i>=0;i--) {const p=deps[i], dep=producers.get(p); if(dep) {if(marks.get(dep)===1) throw Error(`dependency cycle at ${p}`); if(marks.get(dep)!==2) stack.push([dep,false]);} else if(stat(p)===null && declared.has(p)) throw Error(`missing input: ${p}`); } }};
 if(targets.length) targets=targets.map(norm); else if(defaults.length) targets=defaults; else {const used=new Set(edges.flatMap(e=>[...e.ins,...e.implicit,...e.order]));targets=edges.flatMap(e=>e.outs.filter(o=>!used.has(o)));if(!targets.length&&edges.length) throw Error('dependency cycle or no root outputs');}
 for(const t of targets) if(!producers.has(t)) throw Error(`unknown target: ${t}`);
 for(const t of targets) validate(producers.get(t));
 for(const e of sorted) {const promise=(async()=>{
  const old=state[e.id]||{}; const depPaths=[...new Set([...e.ins,...e.implicit,...e.order,...(old.deps||[])])];
  const results=await Promise.all(depPaths.map(async p=>{let dep=producers.get(p); if(dep) return [p,await memo.get(dep)]; return [p,{changed:false,force:false,mtime:stat(p)}];}));
  const resultMap=new Map(results); const normal=[...e.ins,...e.implicit,...(old.deps||[])];
  if(e.rule==='phony') {const times=new Map(); for(const o of e.outs) {let mtime=stat(o)??0, changed=false, force=stat(o)===null && !normal.length && !e.order.length; for(const p of normal) {const r=resultMap.get(p), v=r?.phony?r.times.get(p):{mtime:stat(p)??0,changed:!!r?.changed,force:false}; mtime=Math.max(mtime,v.mtime??0); changed ||= v.changed; force ||= v.force;} times.set(o,{mtime,changed,force});} return {phony:true,times};}
  const {command,depfile,description}=getBindings(e); if(!command) throw Error(`missing command for ${e.outs[0]}`);
  const outTimes=e.outs.map(stat), oldest=Math.min(...outTimes.map(x=>x??-Infinity));
  let dirty=outTimes.some(x=>x===null)||old.command!==command;
  for(const p of normal) {const res=resultMap.get(p), v=res?.phony?res.times.get(p):{mtime:stat(p),changed:!!res?.changed,force:false}; if(v.mtime===null||v.mtime>oldest||v.force||v.changed) dirty=true;}
  if(dirty) {if(dry){console.log(command);} else {delete state[e.id]; fs.writeFileSync(stateFile,JSON.stringify(state)); if(description) console.log(description); else console.log(command); await run(command); let deps=[]; if(depfile) {try {const content=fs.readFileSync(depfile,'utf8');const colon=content.indexOf(':');if(colon>=0) deps=content.slice(colon+1).trim().split(/\s+/).filter(Boolean).map(norm);} catch(err){if(err.code!=='ENOENT') throw err;}} state[e.id]={command,deps}; fs.writeFileSync(stateFile,JSON.stringify(state));}}
  return {changed:dirty,force:false,mtime:Math.max(0,...e.outs.map(o=>stat(o)??0))};
 })().catch(err=>{failure=true;throw err;}); memo.set(e,promise);}
 await Promise.all([...memo.values()]);
} catch(err) {console.error(`ninja: ${err.message}`);process.exitCode=1;}
