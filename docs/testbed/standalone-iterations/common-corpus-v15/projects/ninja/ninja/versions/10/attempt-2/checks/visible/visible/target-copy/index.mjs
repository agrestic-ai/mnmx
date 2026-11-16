#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';

const cwd=process.cwd();
const norm=s=>{let n=path.posix.normalize(s); return n.length>1?n.replace(/\/+$/, ''):n;};
let manifest='build.ninja', jobs=1, dry=false, targets=[];
try {
 for(let i=2;i<process.argv.length;i++) {let a=process.argv[i]; if(a==='-f') manifest=process.argv[++i]; else if(a.startsWith('-f')&&a.length>2) manifest=a.slice(2); else if(a==='-j') jobs=Number(process.argv[++i]); else if(a.startsWith('-j')&&a.length>2) jobs=Number(a.slice(2)); else if(a==='-n') dry=true; else if(a.startsWith('-')) throw Error(`unknown option ${a}`); else targets.push(norm(a));}
 if(!Number.isInteger(jobs)||jobs<1) throw Error('invalid job count');
 const lines=fs.readFileSync(manifest,'utf8').split(/\r?\n/);
 const globals=Object.create(null),rules=new Map(),edges=[],outputs=new Map(),defaults=[]; let context=null;
 const expand=(value,vars,stack=[])=>String(value??'').replace(/\$(?:\{([^}]+)\}|([A-Za-z0-9_-]+)|(.))/g,(_,a,b,c)=>{if(c) return c==='$'?'$':c; let name=a||b;if(stack.includes(name)) return ''; return expand(vars[name]??'',vars,[...stack,name]);});
 for(const raw of lines){if(!raw.trim()||/^\s*#/.test(raw)) continue;
  if(/^\s/.test(raw)){let m=raw.trim().match(/^([^\s=]+)\s*=\s*(.*)$/); if(m&&context) context[m[1]]=m[2]; continue;}
  context=null; let m;
  if((m=raw.match(/^rule\s+(\S+)\s*$/))){context=Object.create(null);rules.set(m[1],context);continue;}
  if((m=raw.match(/^build\s+(.+?):\s*(\S+)(?:\s+(.*))?$/))){let outs=expand(m[1],globals).trim().split(/\s+/).map(norm), rule=m[2], words=expand(m[3]||'',globals).trim().split(/\s+/).filter(Boolean);let explicit=[],implicit=[],order=[],part=explicit;for(let w of words){if(w==='|')part=implicit;else if(w==='||')part=order;else part.push(norm(w));}let e={outs,rule,explicit,implicit,order,vars:Object.create(null)}; for(let o of outs){if(outputs.has(o))throw Error(`duplicate output ${o}`); outputs.set(o,e);}edges.push(e);context=e.vars;continue;}
  if((m=raw.match(/^default\s+(.+)$/))){defaults.push(...expand(m[1],globals).trim().split(/\s+/).map(norm));continue;}
  if((m=raw.match(/^([^\s=]+)\s*=\s*(.*)$/))){globals[m[1]]=expand(m[2],globals);continue;}
  throw Error(`invalid manifest line: ${raw}`);
 }
 for(const e of edges) if(e.rule!=='phony'&&!rules.has(e.rule)) throw Error(`unknown rule ${e.rule}`);
 // Select an owned state file without ever overwriting an input, output, depfile, or existing user file.
 const reserved=new Set([norm(manifest),...edges.flatMap(e=>[...e.outs,...e.explicit,...e.implicit,...e.order])]);
 for(const e of edges){if(e.rule!=='phony'){let r=rules.get(e.rule); if(r?.depfile) reserved.add(norm(expand(r.depfile,{...globals,...e.vars,in:e.explicit.join(' '),out:e.outs.join(' ')})));}}
 let statefile,ownedContents,state=Object.create(null);
 for(const name of fs.readdirSync(cwd).filter(n=>/^\.ninja-rebuild-cache-\d+\.json$/.test(n)).sort((a,b)=>Number(a.match(/\d+/)[0])-Number(b.match(/\d+/)[0]))){if(reserved.has(name))continue;let f=path.join(cwd,name);try{let contents=fs.readFileSync(f,'utf8'),data=JSON.parse(contents);if(data?.format==='rebuild-cache-v1' && data.entries && typeof data.entries==='object'){statefile=f;ownedContents=contents;state=Object.assign(Object.create(null),data.entries);break;}}catch{}}
 // Commands may create or replace any path, including the cache candidate. Only
 // update a file whose exact contents still match our last write; otherwise
 // claim an unused candidate exclusively and leave the command's file alone.
 const save=()=>{let contents=JSON.stringify({format:'rebuild-cache-v1',entries:state});
  if(statefile&&ownedContents!==undefined){try{if(fs.readFileSync(statefile,'utf8')===ownedContents){fs.writeFileSync(statefile,contents);ownedContents=contents;return;}}catch{} statefile=undefined;ownedContents=undefined;}
  for(let i=0;;i++){let name=`.ninja-rebuild-cache-${i}.json`;if(reserved.has(name))continue;let f=path.join(cwd,name);try{fs.writeFileSync(f,contents,{flag:'wx'});statefile=f;ownedContents=contents;return;}catch(err){if(err.code==='EEXIST'||err.code==='EISDIR')continue;throw err;}}
 };
 const key=e=>e.outs.join('\u0000');
 function varsFor(e){return {...globals,...e.vars,in:e.explicit.join(' '),out:e.outs.join(' ')};}
 function binding(e,name){let rule=rules.get(e.rule)||{};return expand(rule[name]??'',varsFor(e));}
 function discovered(e){let x=state[key(e)]?.deps;return Array.isArray(x)?x.filter(s=>typeof s==='string').map(norm):[];}
 function deps(e){return [...new Set([...e.explicit,...e.implicit,...e.order,...discovered(e)])];}
 const stat=p=>{try{return fs.statSync(p);}catch{return null;}};
 if(!targets.length){if(defaults.length)targets=defaults;else {let consumed=new Set(edges.flatMap(e=>deps(e)));targets=edges.flatMap(e=>e.outs.filter(o=>!consumed.has(o)));if(!targets.length&&edges.length) throw Error('dependency cycle or no root outputs');}}
 for(const t of targets) if(!outputs.has(t))throw Error(`unknown target ${t}`);
 const marks=new Map(), ordered=[];
 for(const t of targets){let stack=[[outputs.get(t),false]];while(stack.length){let [e,done]=stack.pop();if(done){marks.set(e,2);ordered.push(e);continue;}if(marks.get(e)===2)continue;if(marks.get(e)===1)throw Error(`dependency cycle at ${e.outs[0]}`);marks.set(e,1);stack.push([e,true]);let ds=deps(e);for(let i=ds.length-1;i>=0;i--){let d=ds[i],p=outputs.get(d);if(p){if(marks.get(p)===1)throw Error(`dependency cycle at ${d}`);if(marks.get(p)!==2)stack.push([p,false]);}else if(!stat(d))throw Error(`missing input ${d}`);}}}
 let active=0, queue=[];function acquire(){return new Promise(resolve=>{if(active<jobs){active++;resolve();}else queue.push(resolve);});}function release(){active--;if(queue.length){active++;queue.shift()();}}
 let failed=false;const memo=new Map();
 for(const e of ordered){const promise=(async()=>{let all=deps(e);let results=await Promise.all(all.map(d=>{let producer=outputs.get(d);return producer?memo.get(producer):{changed:false,mtime:stat(d)?.mtimeMs??0};})); let byName=new Map(all.map((d,i)=>[d,results[i]]));
  const normal=[...new Set([...e.explicit,...e.implicit,...discovered(e)])];
  const info=d=>{let p=outputs.get(d),r=byName.get(d);return p?.rule==='phony' ? r.forPath(d) : {changed:r?.changed??false,mtime:stat(d)?.mtimeMs??0};};
  if(e.rule==='phony'){let items=normal.map(info), changed=items.some(x=>x.changed), mt=Math.max(0,...items.map(x=>x.mtime));let values=new Map(e.outs.map(o=>{let own=stat(o);return [o,{changed:(!normal.length&&!e.order.length&&!own)||changed,mtime:Math.max(own?.mtimeMs??0,mt)}];}));return {forPath:o=>values.get(o)};}
  let command=binding(e,'command');if(!command)throw Error(`rule ${e.rule} has no command`);let stats=e.outs.map(stat), oldest=stats.some(s=>!s)?-Infinity:Math.min(...stats.map(s=>s.mtimeMs));let dirty=oldest===-Infinity||state[key(e)]?.command!==command||normal.some(d=>{let r=info(d);return r.changed||r.mtime>oldest;});
  if(dirty){if(dry){console.log(command);return {changed:true};}await acquire();try{if(failed)throw Error('build stopped');delete state[key(e)];save();let code=await new Promise((resolve,reject)=>{let child=spawn(command,{cwd,shell:true,stdio:'inherit'});child.on('error',reject);child.on('close',resolve);});if(code!==0){failed=true;throw Error(`command failed: ${command}`);}let depfile=binding(e,'depfile'), discoveredDeps=[];if(depfile){let content=fs.readFileSync(depfile,'utf8');let colon=content.indexOf(':');if(colon<0)throw Error(`invalid depfile ${depfile}`);discoveredDeps=content.slice(colon+1).trim().split(/\s+/).filter(Boolean).map(norm);}state[key(e)]={command,deps:discoveredDeps};save();}finally{release();}}
  return {changed:dirty};})();memo.set(e,promise);}
 await Promise.all(targets.map(t=>memo.get(outputs.get(t))));
} catch(e){console.error(e?.message||String(e));process.exitCode=1;}
