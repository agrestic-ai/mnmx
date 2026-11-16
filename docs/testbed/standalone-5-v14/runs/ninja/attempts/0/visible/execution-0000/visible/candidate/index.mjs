#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';

const cwd=process.cwd();
let manifest='build.ninja', jobs=1, dry=false, targets=[];
try {
 for(let i=2;i<process.argv.length;i++) {let a=process.argv[i]; if(a==='-f') manifest=process.argv[++i]; else if(a==='-j') jobs=Number(process.argv[++i]); else if(/^\-j\d+$/.test(a)) jobs=Number(a.slice(2)); else if(a==='-n') dry=true; else if(a.startsWith('-')) throw Error(`unknown option ${a}`); else targets.push(a);}
 if(!Number.isInteger(jobs)||jobs<1||!manifest) throw Error('invalid options');
 const text=fs.readFileSync(manifest,'utf8');
 const globals={}, rules=new Map(), edges=[], outputs=new Map(), defaults=[];
 const norm=s=>path.posix.normalize(s);
 const expand=(s,lookup,stack=[])=>s.replace(/\$(?:\{([^}]+)\}|([A-Za-z0-9_-]+)|(.))/g,(_,a,b,c)=>{let k=a||b;if(!k) return c==='$'?'$':c===' '? ' ':c===':'?':':`$${c}`; if(stack.includes(k)) return ''; let v=lookup(k); return v==null?'':expand(String(v),lookup,[...stack,k]);});
 const globalExpand=s=>expand(s,k=>globals[k]);
 let current=null;
 for(const raw of text.split(/\r?\n/)) {
  if(!raw.trim()||/^\s*#/.test(raw)) continue;
  if(/^\s/.test(raw)) {if(!current) throw Error('unexpected indentation'); let m=raw.trim().match(/^([\w-]+)\s*=\s*(.*)$/); if(!m) throw Error('invalid binding'); current[m[1]]=m[2]; continue;}
  current=null;
  let m;
  if((m=raw.match(/^rule\s+(\S+)\s*$/))) {current={};rules.set(m[1],current);continue;}
  if((m=raw.match(/^build\s+(.+?):\s*(\S+)(?:\s+(.*))?$/))) {
   let outs=globalExpand(m[1]).trim().split(/\s+/).filter(x=>x&&x!=='|').map(norm); let toks=globalExpand(m[3]||'').trim().split(/\s+/).filter(Boolean); let parts=[[],[],[]], mode=0; for(const t of toks){if(t==='|') mode=1;else if(t==='||') mode=2;else parts[mode].push(norm(t));}
   let edge={outs,rule:m[2],explicit:parts[0],implicit:parts[1],order:parts[2],vars:{}}; if(!outs.length) throw Error('missing output'); for(const o of outs){if(outputs.has(o))throw Error(`duplicate output ${o}`);outputs.set(o,edge);} edges.push(edge);current=edge.vars;continue;
  }
  if((m=raw.match(/^default\s+(.+)$/))) {defaults.push(...globalExpand(m[1]).trim().split(/\s+/).map(norm));continue;}
  if((m=raw.match(/^([\w-]+)\s*=\s*(.*)$/))) {globals[m[1]]=globalExpand(m[2]);continue;}
  throw Error(`invalid manifest line: ${raw}`);
 }
 const stateFile=path.join(cwd,'.ninja-rebuild-state.json'); let state={}; try{state=JSON.parse(fs.readFileSync(stateFile,'utf8'));}catch{}
 const binding=(e,key)=>{const rule=rules.get(e.rule)||{}; let lookup=k=>k==='in'?e.explicit.join(' '):k==='out'?e.outs.join(' '):Object.hasOwn(e.vars,k)?e.vars[k]:globals[k]; return expand(Object.hasOwn(e.vars,key)?e.vars[key]:(rule[key]||''),lookup);};
 for(const e of edges) {if(e.rule!=='phony'&&!rules.has(e.rule))throw Error(`unknown rule ${e.rule}`); e.key=e.outs.join('\u0000'); e.previous=state[e.key]||{}; e.discovered=Array.isArray(e.previous.deps)?e.previous.deps:[];}
 if(!targets.length) {targets=defaults.length?defaults:[...outputs.keys()].filter(o=>!edges.some(e=>[...e.explicit,...e.implicit,...e.order].includes(o))); if(!targets.length&&edges.length) throw Error('dependency cycle or no root outputs');} else targets=targets.map(norm);
 for(const t of targets) if(!outputs.has(t)) throw Error(`unknown target ${t}`);
 const visiting=new Set(), visited=new Set();
 function validate(e) {if(visiting.has(e))throw Error('dependency cycle');if(visited.has(e))return;visiting.add(e); for(const p of [...e.explicit,...e.implicit,...e.order,...e.discovered]) {let dep=outputs.get(p);if(dep)validate(dep);else if(!fs.existsSync(p))throw Error(`missing input ${p}`);}visiting.delete(e);visited.add(e);}
 for(const t of targets) validate(outputs.get(t));
 let running=0, queue=[]; const acquire=()=>new Promise(resolve=>{queue.push(resolve);dispatch();}); function dispatch(){while(running<jobs&&queue.length){running++;queue.shift()();}} function release(){running--;dispatch();}
 const mt=p=>{try{return fs.statSync(p).mtimeMs;}catch{return null;}};
 let failed=false, promises=new Map();
 async function build(e) {if(promises.has(e))return promises.get(e); let promise=(async()=>{
  const regular=[...e.explicit,...e.implicit,...e.discovered], all=[...regular,...e.order]; let results=await Promise.all(all.map(async p=>{let d=outputs.get(p);if(d)return build(d);if(!fs.existsSync(p))throw Error(`missing input ${p}`);return {changed:false,force:false};}));
  if(e.rule==='phony') {let force=all.length===0&&e.outs.some(o=>mt(o)===null);return {changed:force||results.some(r=>r.changed),force:force||results.some(r=>r.force)};}
  let command=binding(e,'command');if(!command)throw Error(`missing command for ${e.rule}`);
  let outTimes=e.outs.map(mt), oldest=outTimes.some(x=>x===null)?null:Math.min(...outTimes); let dirty=oldest===null||e.previous.command!==command;
  for(let i=0;i<regular.length;i++){let p=regular[i], t=mt(p); if(results[i].force||results[i].changed||t!==null&&oldest!==null&&t>oldest) dirty=true;}
  if(!dirty)return {changed:false,force:false};
  if(dry){console.log(command);return {changed:true,force:false};}
  await acquire(); if(failed){release();throw Error('build stopped');}
  try {console.log(command);let code=await new Promise((resolve,reject)=>{let child=spawn(command,{cwd,shell:true,stdio:'inherit'});child.on('error',reject);child.on('close',resolve);});if(code!==0){failed=true;throw Error(`command failed (${code})`);}
   let depfile=binding(e,'depfile'), deps=[]; if(depfile){let data=fs.readFileSync(depfile,'utf8');let colon=data.indexOf(':');if(colon<0)throw Error(`invalid depfile ${depfile}`);deps=data.slice(colon+1).trim().split(/\s+/).filter(Boolean).map(norm);}
   state[e.key]={command,deps}; fs.writeFileSync(stateFile,JSON.stringify(state)); return {changed:true,force:false};
  } finally {release();}
 })();promises.set(e,promise);return promise;}
 await Promise.all(targets.map(t=>build(outputs.get(t))));
} catch(e) {console.error(e.message||String(e));process.exitCode=1;}
