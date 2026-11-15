#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';

const args=process.argv.slice(2); let file='build.ninja', jobs=1, dry=false, targets=[];
try {
 for(let i=0;i<args.length;i++){let a=args[i]; if(a==='-f') file=args[++i]; else if(a.startsWith('-f')&&a.length>2) file=a.slice(2); else if(a==='-j') jobs=Number(args[++i]); else if(a.startsWith('-j')&&a.length>2) jobs=Number(a.slice(2)); else if(a==='-n') dry=true; else if(a.startsWith('-')) throw Error(`unknown option ${a}`); else targets.push(a);}
 if(!file || !Number.isInteger(jobs)||jobs<1) throw Error('invalid arguments');
 const lines=fs.readFileSync(file,'utf8').replace(/\r\n/g,'\n').split('\n');
 const canonical=p=>path.normalize(p);
 const globals={}, rules=new Map(), edges=[], outputs=new Map(), defaults=[]; let current=null;
 const expand=(s,lookup,stack=[])=>String(s??'').replace(/\$\$|\$\{|\$[A-Za-z0-9_.-]+|\$./g,(m,off,whole)=>{
   if(m==='$$') return '$';
   if(m==='${'){const end=whole.indexOf('}',off+2); return m;} // handled by alternate expansion below
   if(m.length===2&&!/[A-Za-z0-9_.-]/.test(m[1])) return m[1];
   const key=m.slice(1); if(stack.includes(key)) return ''; return lookup(key,[...stack,key])??'';
 });
 function interpolate(s,lookup,stack=[]){return String(s??'').replace(/\$\$|\$\{([^}]+)\}|\$([A-Za-z0-9_-]+)|\$(.)/g,(_,br,plain,escaped)=>{if(escaped!==undefined)return escaped;if(br===undefined&&plain===undefined)return '$';let k=br??plain;if(stack.includes(k))return '';return lookup(k,[...stack,k])??'';});}
 const globalValue=(k,stack)=>interpolate(globals[k]??'',globalValue,stack);
 for(const raw of lines){if(!raw.trim()||/^\s*#/.test(raw))continue;
  if(/^\s/.test(raw)){let m=raw.trim().match(/^([\w.-]+)\s*=\s*(.*)$/); if(!m||!current) throw Error('invalid binding'); current.vars[m[1]]=m[2]; continue;}
  current=null; let m;
  if((m=raw.match(/^rule\s+(\S+)\s*$/))){current={vars:{}};rules.set(m[1],current);}
  else if((m=raw.match(/^build\s+(.+?):\s*(\S+)(?:\s+(.*))?$/))){let outs=interpolate(m[1],globalValue).trim().split(/\s+/).filter(x=>x&&x!=='|');let parts=interpolate(m[3]??'',globalValue).trim().split(/\s+/).filter(Boolean);let ex=[],imp=[],order=[],dest=ex;for(const p of parts){if(p==='|')dest=imp;else if(p==='||')dest=order;else dest.push(p);} current={outs,rule:m[2],ex,imp,order,vars:{}};edges.push(current);for(const o of outs){if(outputs.has(canonical(o)))throw Error(`duplicate output ${o}`);outputs.set(canonical(o),current);}}
  else if((m=raw.match(/^default\s+(.+)$/))) defaults.push(...interpolate(m[1],globalValue).trim().split(/\s+/));
  else if((m=raw.match(/^([\w.-]+)\s*=\s*(.*)$/))) globals[m[1]]=interpolate(m[2],globalValue);
  else throw Error(`invalid manifest line: ${raw}`);
 }
 if(!targets.length){if(defaults.length)targets=defaults;else{let used=new Set(edges.flatMap(e=>[...e.ex,...e.imp,...e.order].map(canonical)));targets=edges.flatMap(e=>e.outs.filter(o=>!used.has(canonical(o))));if(edges.length&&!targets.length)throw Error('could not determine root nodes of build graph');}}
 const stateFile='.ninja-rebuild-state.json'; let state={};try{state=JSON.parse(fs.readFileSync(stateFile,'utf8'));}catch{}
 let next={...state}; const stat=p=>{try{return fs.statSync(p).mtimeMs}catch{return null}};
 function value(e,k){let rule=rules.get(e.rule);function lookup(name,stack){if(name==='in')return e.ex.join(' ');if(name==='out')return e.outs.join(' ');let raw=Object.hasOwn(e.vars,name)?e.vars[name]:Object.hasOwn(rule?.vars??{},name)?rule.vars[name]:globals[name];return interpolate(raw??'',lookup,stack);}return lookup(k,[k]);}
 // Validate the complete reachable graph before starting commands.
 let visiting=new Set(),visited=new Set(); function validatePath(p){let e=outputs.get(canonical(p));if(!e){if(stat(p)===null)throw Error(`missing input or unknown target: ${p}`);return;}if(visiting.has(e))throw Error(`dependency cycle at ${p}`);if(visited.has(e))return; if(e.rule!=='phony'&&!rules.has(e.rule))throw Error(`unknown rule ${e.rule}`);visiting.add(e);for(let d of [...e.ex,...e.imp,...e.order])validatePath(d);for(let d of state[e.outs.join('\u0000')]?.deps??[]){if(outputs.has(canonical(d)))validatePath(d);}visiting.delete(e);visited.add(e);}
 for(const t of targets){if(!outputs.has(canonical(t)))throw Error(`unknown target: ${t}`);validatePath(t);}
 let running=0,queue=[];function acquire(){return new Promise(resolve=>{if(running<jobs){running++;resolve();}else queue.push(resolve);});}function release(){running--;if(queue.length){running++;queue.shift()();}}
 let failed=false; const promises=new Map();
 async function buildPath(p){let e=outputs.get(canonical(p));if(!e)return {changed:false,mtime:stat(p)};return buildEdge(e);}
 async function buildEdge(e){if(promises.has(e))return promises.get(e);let promise=(async()=>{
  const key=e.outs.join('\u0000'), old=state[key];
  const deps=await Promise.all([...e.ex,...e.imp,...e.order].map(buildPath));
  const discoveredDeps=await Promise.all((old?.deps??[]).map(buildPath));
  if(e.rule==='phony'){let times=deps.slice(0,e.ex.length+e.imp.length).map(x=>x.mtime).filter(x=>x!==null);return {changed:deps.slice(0,e.ex.length+e.imp.length).some(x=>x.changed),mtime:times.length?Math.max(...times):stat(e.outs[0])};}
  const command=value(e,'command'); if(!command)throw Error(`missing command for ${e.rule}`);
  let outTimes=e.outs.map(stat), oldest=outTimes.some(x=>x===null)?null:Math.min(...outTimes);let dirty=oldest===null||!old||old.command!==command;
  let normal=deps.slice(0,e.ex.length+e.imp.length); if(normal.some(d=>d.changed||(d.mtime!==null&&oldest!==null&&d.mtime>oldest)))dirty=true;
  for(let i=0;i<discoveredDeps.length;i++){let d=discoveredDeps[i];if(d.changed||d.mtime===null||(oldest!==null&&d.mtime>oldest)||(old.depMtimes && d.mtime!==old.depMtimes[i]))dirty=true;}
  if(dirty){if(dry){console.log(command);return {changed:true,mtime:oldest};}await acquire();try{if(failed)throw Error('build stopped');console.log(command);let code=await new Promise((resolve,reject)=>{let child=spawn(command,{shell:true,stdio:'inherit',cwd:process.cwd()});child.on('error',reject);child.on('close',resolve);});if(code!==0){failed=true;throw Error(`command failed: ${command}`);}let depfile=value(e,'depfile'), discovered=[];if(depfile){try{let text=fs.readFileSync(depfile,'utf8');let colon=text.indexOf(':');if(colon>=0)discovered=text.slice(colon+1).trim().split(/\s+/).filter(Boolean);}catch{}}next[key]={command,deps:discovered,depMtimes:discovered.map(stat)};fs.writeFileSync(stateFile,JSON.stringify(next));}finally{release();}}
  let times=e.outs.map(stat).filter(x=>x!==null);return {changed:dirty,mtime:times.length?Math.min(...times):null};
 })();promises.set(e,promise);return promise;}
 await Promise.all(targets.map(buildPath));
} catch(e){console.error(e?.message??String(e));process.exitCode=1;}
