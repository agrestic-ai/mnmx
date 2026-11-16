#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';

const cwd=process.cwd();
const norm=s=>path.posix.normalize(s.replaceAll('\\','/')).replace(/^\.\//,'').replace(/\/$/,'') || '.';
const exists=p=>{try{return fs.statSync(p)}catch(e){if(e.code==='ENOENT'||e.code==='ENOTDIR')return null;throw e}};
function fail(s){throw new Error(s)}
function expand(s,lookup,stack=[]){return s.replace(/\$(?:\{([^}]+)\}|([A-Za-z0-9_-]+)|([$ :]))/g,(_,a,b,c)=>{if(c)return c; const k=a||b;if(stack.includes(k))return '';return lookup(k,[...stack,k])??''})}
let args=process.argv.slice(2), manifest='build.ninja', jobs=1, dry=false, targets=[];
for(let i=0;i<args.length;i++){let a=args[i];if(a==='-f')manifest=args[++i];else if(a.startsWith('-f')&&a.length>2)manifest=a.slice(2);else if(a==='-j')jobs=Number(args[++i]);else if(a.startsWith('-j')&&a.length>2)jobs=Number(a.slice(2));else if(a==='-n')dry=true;else if(a.startsWith('-'))fail('Unknown option '+a);else targets.push(norm(a))}
if(!manifest||!Number.isInteger(jobs)||jobs<1)fail('Invalid arguments');
const globals=Object.create(null),rules=Object.create(null),edges=[],outputs=new Map(),defaults=[];let block=null;
const text=fs.readFileSync(manifest,'utf8');
for(const raw of text.split(/\r?\n/)){
 if(!raw.trim()||/^\s*#/.test(raw))continue;
 const ind=/^\s/.test(raw), line=raw.trim();
 const assign=line.match(/^([\w-]+)\s*=\s*(.*)$/);
 if(ind){if(!block||!assign)fail('Invalid binding: '+line);block[assign[1]]=assign[2];continue}
 block=null;
 if(assign){const lookup=(k,stack)=>expand(globals[k]??'',lookup,stack);globals[assign[1]]=expand(assign[2],lookup);continue}
 let m=line.match(/^rule\s+(\S+)\s*$/);if(m){block=rules[m[1]]=Object.create(null);continue}
 m=line.match(/^default\s+(.+)$/);if(m){const lookup=(k,stack)=>expand(globals[k]??'',lookup,stack);defaults.push(...expand(m[1],lookup).trim().split(/\s+/).map(norm));continue}
 m=line.match(/^build\s+(.+?):\s*(\S+)(?:\s+(.*))?$/);if(m){
  const lookup=(k,stack)=>expand(globals[k]??'',lookup,stack);const outs=expand(m[1],lookup).trim().split(/\s+/).filter(x=>x!=='|').map(norm);const tokens=expand(m[3]||'',lookup).trim().split(/\s+/).filter(Boolean);let section=0;const ins=[[],[],[]];for(const t of tokens){if(t==='|')section=1;else if(t==='||')section=2;else ins[section].push(norm(t))}
  const e={outs,rule:m[2],explicit:ins[0],implicit:ins[1],order:ins[2],vars:Object.create(null)};if(!outs.length)fail('Missing output');for(const o of outs){if(outputs.has(o))fail('Duplicate output '+o);outputs.set(o,e)}edges.push(e);block=e.vars;continue
 }
 fail('Invalid statement: '+line);
}
for(const e of edges)if(e.rule!=='phony'&&!rules[e.rule])fail('Unknown rule '+e.rule);
// State is stored under a selected private name that does not claim any graph path.
const reserved=new Set([norm(manifest)]);
for(const e of edges){for(const p of [...e.outs,...e.explicit,...e.implicit,...e.order])reserved.add(p)}
for(const e of edges){if(e.rule!=='phony'){const rule=rules[e.rule];const lookup=(k,stack=[])=>{if(k==='in')return e.explicit.join(' ');if(k==='out')return e.outs.join(' ');const v=Object.hasOwn(e.vars,k)?e.vars[k]:globals[k];return v===undefined?'':expand(v,lookup,stack)};const d=expand(rule.depfile??'',lookup);if(d)reserved.add(norm(d))}}
let stateFile; let state=Object.create(null);
for(let i=0;;i++){const name='.ninja-reconstruction-state'+(i?'-'+i:'')+'.json';if(reserved.has(name))continue;let data;try{data=JSON.parse(fs.readFileSync(name,'utf8'))}catch{}if(data?.format==='ninja-reconstruction-v1' && data.entries && typeof data.entries==='object'){stateFile=name;state=Object.assign(Object.create(null),data.entries);break}if(!exists(name)){stateFile=name;break}}
function save(){fs.writeFileSync(stateFile,JSON.stringify({format:'ninja-reconstruction-v1',entries:state}))}
const key=e=>e.outs.join('\u0000');
function context(e){const rule=rules[e.rule]||{};const lookup=(k,stack=[])=>{if(k==='in')return e.explicit.join(' ');if(k==='out')return e.outs.join(' ');let v=Object.hasOwn(e.vars,k)?e.vars[k]:globals[k];return v===undefined?'':expand(v,lookup,stack)};return {value:k=>expand(rule[k]??'',lookup),lookup}}
function discovered(e){const x=state[key(e)];return Array.isArray(x?.deps)?x.deps.map(norm):[]}
const consumed=new Set();for(const e of edges)for(const x of [...e.explicit,...e.implicit,...e.order])consumed.add(x);
if(!targets.length)targets=defaults.length?defaults:[...outputs.keys()].filter(x=>!consumed.has(x));
if(!targets.length&&edges.length)fail('No root targets (dependency cycle)');
for(const t of targets)if(!outputs.has(t))fail('Unknown target: '+t);
const visiting=new Set(),visited=new Set(),ordered=[];
for(const t of targets){const stack=[{e:outputs.get(t),exit:false}];while(stack.length){const {e,exit}=stack.pop();if(exit){visiting.delete(e);visited.add(e);ordered.push(e);continue}if(visited.has(e))continue;if(visiting.has(e))fail('Dependency cycle at '+e.outs[0]);visiting.add(e);stack.push({e,exit:true});const deps=[...e.explicit,...e.implicit,...e.order,...discovered(e)];for(let i=deps.length-1;i>=0;i--){const p=deps[i],dep=outputs.get(p);if(dep){if(visiting.has(dep))fail('Dependency cycle at '+p);if(!visited.has(dep))stack.push({e:dep,exit:false})}else if(!exists(p))fail('Missing input: '+p)}}}
const promises=new Map();let active=0;const waiting=[];let failed=false;
async function acquire(){if(active>=jobs)await new Promise(r=>waiting.push(r));active++}
function release(){active--;waiting.shift()?.()}
function runCommand(cmd){return new Promise((resolve,reject)=>{const child=spawn(cmd,{cwd,shell:true,stdio:'inherit'});child.on('error',reject);child.on('close',code=>code===0?resolve():reject(new Error('Command failed: '+cmd)))})}
function build(e){if(promises.has(e))return promises.get(e);const p=(async()=>{
 const all=[...e.explicit,...e.implicit,...e.order,...discovered(e)];const producers=[...new Set(all.map(x=>outputs.get(x)).filter(Boolean))];const results=await Promise.all(producers.map(x=>promises.get(x)));const changed=new Map(producers.map((x,i)=>[x,results[i]]));
 if(failed)throw new Error('Build stopped');
 if(e.rule==='phony'){
  const inputless=!e.explicit.length&&!e.implicit.length&&!e.order.length;
  const missing=e.outs.some(o=>!exists(o));
  const time=Math.max(0,...[...e.explicit,...e.implicit].map(x=>Math.max(exists(x)?.mtimeMs||0,changed.get(outputs.get(x))?.time||0)));
  return {dirty:(inputless&&missing)||[...e.explicit,...e.implicit].some(x=>changed.get(outputs.get(x))?.dirty),phony:true,time};
 }
 const ctx=context(e),cmd=ctx.value('command');if(!cmd)fail('Missing command for '+e.rule);
 const st=state[key(e)];const outStats=e.outs.map(exists);let dirty=outStats.some(x=>!x)||!st||st.command!==cmd;const oldest=outStats.every(Boolean)?Math.min(...outStats.map(x=>x.mtimeMs)):0;
 for(const inp of [...e.explicit,...e.implicit,...discovered(e)]){const producer=outputs.get(inp),res=producer&&changed.get(producer);if(res?.dirty)dirty=true;if(res?.phony&&res.time>oldest)dirty=true;const stat=exists(inp);if(stat&&stat.mtimeMs>oldest)dirty=true;if(!stat&&!producer)fail('Missing input: '+inp)}
 if(!dirty)return {dirty:false,phony:false};
 if(dry){console.log(cmd);return {dirty:true,phony:false}}
 await acquire();try{if(failed)throw new Error('Build stopped');delete state[key(e)];save();console.log(cmd);await runCommand(cmd);let deps=[];const depfile=ctx.value('depfile');if(depfile){const data=fs.readFileSync(depfile,'utf8');const colon=data.indexOf(':');if(colon<0)fail('Invalid depfile '+depfile);deps=data.slice(colon+1).trim().split(/\s+/).filter(Boolean).map(norm)}state[key(e)]={command:cmd,deps};save();return {dirty:true,phony:false}}catch(err){failed=true;throw err}finally{release()}
 })();promises.set(e,p);return p}
try{for(const e of ordered)build(e);await Promise.all(ordered.map(e=>promises.get(e)))}catch(e){console.error(e.message);process.exitCode=1}
