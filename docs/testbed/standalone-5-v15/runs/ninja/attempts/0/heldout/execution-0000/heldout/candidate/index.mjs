#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';

const cwd=process.cwd();
const norm=s=>path.posix.normalize(s);
let manifest='build.ninja', jobs=1, dry=false, targets=[];
try {
 for(let i=2;i<process.argv.length;i++) {let a=process.argv[i]; if(a==='-f') manifest=process.argv[++i]; else if(a.startsWith('-f')&&a.length>2) manifest=a.slice(2); else if(a==='-j') jobs=Number(process.argv[++i]); else if(a.startsWith('-j')&&a.length>2) jobs=Number(a.slice(2)); else if(a==='-n') dry=true; else if(a.startsWith('-')) throw Error(`unknown option ${a}`); else targets.push(norm(a));}
 if(!Number.isInteger(jobs)||jobs<1) throw Error('invalid job count');
 const lines=fs.readFileSync(manifest,'utf8').split(/\r?\n/);
 const globals={},rules=new Map(),edges=[],outputs=new Map(),defaults=[]; let context=null;
 const expand=(value,vars,stack=[])=>String(value??'').replace(/\$(?:\{([^}]+)\}|([A-Za-z0-9_-]+)|(.))/g,(_,a,b,c)=>{if(c) return c==='$'?'$':c; let name=a||b;if(stack.includes(name)) return ''; return expand(vars[name]??'',vars,[...stack,name]);});
 for(const raw of lines){if(!raw.trim()||/^\s*#/.test(raw)) continue;
  if(/^\s/.test(raw)){let m=raw.trim().match(/^([^\s=]+)\s*=\s*(.*)$/); if(m&&context) context[m[1]]=m[2]; continue;}
  context=null; let m;
  if((m=raw.match(/^rule\s+(\S+)\s*$/))){context={};rules.set(m[1],context);continue;}
  if((m=raw.match(/^build\s+(.+?):\s*(\S+)(?:\s+(.*))?$/))){let outs=expand(m[1],globals).trim().split(/\s+/).map(norm), rule=m[2], words=expand(m[3]||'',globals).trim().split(/\s+/).filter(Boolean);let explicit=[],implicit=[],order=[],part=explicit;for(let w of words){if(w==='|')part=implicit;else if(w==='||')part=order;else part.push(norm(w));}let e={outs,rule,explicit,implicit,order,vars:{}}; for(let o of outs){if(outputs.has(o))throw Error(`duplicate output ${o}`); outputs.set(o,e);}edges.push(e);context=e.vars;continue;}
  if((m=raw.match(/^default\s+(.+)$/))){defaults.push(...expand(m[1],globals).trim().split(/\s+/).map(norm));continue;}
  if((m=raw.match(/^([^\s=]+)\s*=\s*(.*)$/))){globals[m[1]]=expand(m[2],globals);continue;}
  throw Error(`invalid manifest line: ${raw}`);
 }
 for(const e of edges) if(e.rule!=='phony'&&!rules.has(e.rule)) throw Error(`unknown rule ${e.rule}`);
 const statefile=path.join(cwd,'.ninja-rebuild-state.json'); let state={};try{state=JSON.parse(fs.readFileSync(statefile,'utf8'));}catch{} if(!state||typeof state!=='object')state={};
 const key=e=>e.outs.join('\u0000');
 function varsFor(e){return {...globals,...e.vars,in:e.explicit.join(' '),out:e.outs.join(' ')};}
 function binding(e,name){let rule=rules.get(e.rule)||{};return expand(rule[name]??'',varsFor(e));}
 function discovered(e){let x=state[key(e)]?.deps;return Array.isArray(x)?x.filter(s=>typeof s==='string').map(norm):[];}
 function deps(e){return [...new Set([...e.explicit,...e.implicit,...e.order,...discovered(e)])];}
 const stat=p=>{try{return fs.statSync(p);}catch{return null;}};
 if(!targets.length){if(defaults.length)targets=defaults;else {let consumed=new Set(edges.flatMap(e=>deps(e)));targets=edges.flatMap(e=>e.outs.filter(o=>!consumed.has(o)));if(!targets.length&&edges.length) throw Error('dependency cycle or no root outputs');}}
 for(const t of targets) if(!outputs.has(t))throw Error(`unknown target ${t}`);
 const marks=new Map();function validate(e){if(marks.get(e)===1)throw Error(`dependency cycle at ${e.outs[0]}`);if(marks.get(e)===2)return;marks.set(e,1);for(const d of deps(e)){let p=outputs.get(d);if(p)validate(p);else if(!stat(d))throw Error(`missing input ${d}`);}marks.set(e,2);}for(const t of targets)validate(outputs.get(t));
 let active=0, queue=[];function acquire(){return new Promise(resolve=>{if(active<jobs){active++;resolve();}else queue.push(resolve);});}function release(){active--;if(queue.length){active++;queue.shift()();}}
 let failed=false;const memo=new Map();
 async function build(e){if(memo.has(e))return memo.get(e);const promise=(async()=>{let all=deps(e);let results=await Promise.all(all.map(async d=>{let producer=outputs.get(d);return producer?await build(producer):{dirty:false,mtime:stat(d)?.mtimeMs??0};})); let byName=new Map(all.map((d,i)=>[d,results[i]]));
  if(e.rule==='phony'){let own=e.outs.map(stat).filter(Boolean).map(s=>s.mtimeMs);let dirty=(!all.length&&own.length<e.outs.length)||results.some(r=>r.dirty);let mt=Math.max(0,...own,...results.map(r=>r.mtime));return {dirty,mtime:mt};}
  let command=binding(e,'command');if(!command)throw Error(`rule ${e.rule} has no command`);let stats=e.outs.map(stat), oldest=stats.some(s=>!s)?-Infinity:Math.min(...stats.map(s=>s.mtimeMs));let normal=[...new Set([...e.explicit,...e.implicit,...discovered(e)])];let dirty=oldest===-Infinity||state[key(e)]?.command!==command||normal.some(d=>{let r=byName.get(d);return r?.dirty||(Math.max(stat(d)?.mtimeMs??0,r?.mtime??0)>oldest);});
  if(dirty){if(dry){console.log(command);return {dirty:true,mtime:Date.now()};}await acquire();try{if(failed)throw Error('build stopped');let code=await new Promise((resolve,reject)=>{let child=spawn(command,{cwd,shell:true,stdio:'inherit'});child.on('error',reject);child.on('close',resolve);});if(code!==0){failed=true;throw Error(`command failed: ${command}`);}let depfile=binding(e,'depfile'), discoveredDeps=[];if(depfile){let content=fs.readFileSync(depfile,'utf8');let colon=content.indexOf(':');if(colon<0)throw Error(`invalid depfile ${depfile}`);discoveredDeps=content.slice(colon+1).trim().split(/\s+/).filter(Boolean).map(norm);}state[key(e)]={command,deps:discoveredDeps};fs.writeFileSync(statefile,JSON.stringify(state));}finally{release();}}
  return {dirty:dry&&dirty,mtime:Math.max(0,...e.outs.map(o=>stat(o)?.mtimeMs??0))};})();memo.set(e,promise);return promise;}
 await Promise.all(targets.map(t=>build(outputs.get(t))));
} catch(e){console.error(e?.message||String(e));process.exitCode=1;}
