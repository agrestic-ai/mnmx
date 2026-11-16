#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';

const cwd=process.cwd();
const norm=s=>path.posix.normalize(s.replaceAll('\\','/')).replace(/^\.\//,'');
const exists=p=>{try{return fs.statSync(p)}catch(e){if(e.code==='ENOENT'||e.code==='ENOTDIR')return null;throw e}};
function fail(s){throw new Error(s)}
function expand(s,lookup,stack=[]){return s.replace(/\$(?:\{([^}]+)\}|([A-Za-z0-9_-]+)|([$ :]))/g,(_,a,b,c)=>{if(c)return c; const k=a||b;if(stack.includes(k))return '';return lookup(k,[...stack,k])??''})}
let args=process.argv.slice(2), manifest='build.ninja', jobs=1, dry=false, targets=[];
for(let i=0;i<args.length;i++){let a=args[i];if(a==='-f')manifest=args[++i];else if(a.startsWith('-f')&&a.length>2)manifest=a.slice(2);else if(a==='-j')jobs=Number(args[++i]);else if(a.startsWith('-j')&&a.length>2)jobs=Number(a.slice(2));else if(a==='-n')dry=true;else if(a.startsWith('-'))fail('Unknown option '+a);else targets.push(norm(a))}
if(!manifest||!Number.isInteger(jobs)||jobs<1)fail('Invalid arguments');
const globals={},rules={},edges=[],outputs=new Map(),defaults=[];let block=null;
const text=fs.readFileSync(manifest,'utf8');
for(const raw of text.split(/\r?\n/)){
 if(!raw.trim()||/^\s*#/.test(raw))continue;
 const ind=/^\s/.test(raw), line=raw.trim();
 const assign=line.match(/^([\w-]+)\s*=\s*(.*)$/);
 if(ind){if(!block||!assign)fail('Invalid binding: '+line);block[assign[1]]=assign[2];continue}
 block=null;
 if(assign){const lookup=(k,stack)=>expand(globals[k]??'',lookup,stack);globals[assign[1]]=expand(assign[2],lookup);continue}
 let m=line.match(/^rule\s+(\S+)\s*$/);if(m){block=rules[m[1]]={};continue}
 m=line.match(/^default\s+(.+)$/);if(m){const lookup=(k,stack)=>expand(globals[k]??'',lookup,stack);defaults.push(...expand(m[1],lookup).trim().split(/\s+/).map(norm));continue}
 m=line.match(/^build\s+(.+?):\s*(\S+)(?:\s+(.*))?$/);if(m){
  const lookup=(k,stack)=>expand(globals[k]??'',lookup,stack);const outs=expand(m[1],lookup).trim().split(/\s+/).filter(x=>x!=='|').map(norm);const tokens=expand(m[3]||'',lookup).trim().split(/\s+/).filter(Boolean);let section=0;const ins=[[],[],[]];for(const t of tokens){if(t==='|')section=1;else if(t==='||')section=2;else ins[section].push(norm(t))}
  const e={outs,rule:m[2],explicit:ins[0],implicit:ins[1],order:ins[2],vars:{}};if(!outs.length)fail('Missing output');for(const o of outs){if(outputs.has(o))fail('Duplicate output '+o);outputs.set(o,e)}edges.push(e);block=e.vars;continue
 }
 fail('Invalid statement: '+line);
}
for(const e of edges)if(e.rule!=='phony'&&!rules[e.rule])fail('Unknown rule '+e.rule);
const stateFile=path.join(cwd,'.ninja-rebuild-state.json');let state={};try{state=JSON.parse(fs.readFileSync(stateFile,'utf8'))}catch{}
const key=e=>e.outs.join('\u0000');
function context(e){const rule=rules[e.rule]||{};const lookup=(k,stack=[])=>{if(k==='in')return e.explicit.join(' ');if(k==='out')return e.outs.join(' ');let v=Object.hasOwn(e.vars,k)?e.vars[k]:globals[k];return v===undefined?'':expand(v,lookup,stack)};return {value:k=>expand(rule[k]??'',lookup),lookup}}
function discovered(e){const x=state[key(e)];return Array.isArray(x?.deps)?x.deps.map(norm):[]}
const consumed=new Set();for(const e of edges)for(const x of [...e.explicit,...e.implicit,...e.order])consumed.add(x);
if(!targets.length)targets=defaults.length?defaults:[...outputs.keys()].filter(x=>!consumed.has(x));
if(!targets.length&&edges.length)fail('No root targets (dependency cycle)');
for(const t of targets)if(!outputs.has(t))fail('Unknown target: '+t);
const visiting=new Set(),visited=new Set(),ordered=[];
function visit(e){if(visiting.has(e))fail('Dependency cycle at '+e.outs[0]);if(visited.has(e))return;visiting.add(e);for(const p of [...e.explicit,...e.implicit,...e.order,...discovered(e)]){const dep=outputs.get(p);if(dep)visit(dep);else if(!exists(p))fail('Missing input: '+p)}visiting.delete(e);visited.add(e);ordered.push(e)}
for(const t of targets)visit(outputs.get(t));
const promises=new Map();let active=0;const waiting=[];let failed=false;
async function acquire(){if(active>=jobs)await new Promise(r=>waiting.push(r));active++}
function release(){active--;waiting.shift()?.()}
function runCommand(cmd){return new Promise((resolve,reject)=>{const child=spawn(cmd,{cwd,shell:true,stdio:'inherit'});child.on('error',reject);child.on('close',code=>code===0?resolve():reject(new Error('Command failed: '+cmd)))})}
function build(e){if(promises.has(e))return promises.get(e);const p=(async()=>{
 const all=[...e.explicit,...e.implicit,...e.order,...discovered(e)];const producers=[...new Set(all.map(x=>outputs.get(x)).filter(Boolean))];const results=await Promise.all(producers.map(build));const changed=new Map(producers.map((x,i)=>[x,results[i]]));
 if(failed)throw new Error('Build stopped');
 if(e.rule==='phony'){
  const inputless=!e.explicit.length&&!e.implicit.length&&!e.order.length;
  const missing=e.outs.some(o=>!exists(o));
  const time=Math.max(0,...[...e.explicit,...e.implicit].map(x=>Math.max(exists(x)?.mtimeMs||0,changed.get(outputs.get(x))?.time||0)));
  return {dirty:(inputless&&missing)||[...changed.values()].some(x=>x.dirty),phony:true,time};
 }
 const ctx=context(e),cmd=ctx.value('command');if(!cmd)fail('Missing command for '+e.rule);
 const st=state[key(e)];const outStats=e.outs.map(exists);let dirty=outStats.some(x=>!x)||!st||st.command!==cmd;const oldest=outStats.every(Boolean)?Math.min(...outStats.map(x=>x.mtimeMs)):0;
 for(const inp of [...e.explicit,...e.implicit,...discovered(e)]){const producer=outputs.get(inp),res=producer&&changed.get(producer);if(res?.dirty&&(res.phony||dry))dirty=true;if(res?.phony&&res.time>oldest)dirty=true;const stat=exists(inp);if(stat&&stat.mtimeMs>oldest)dirty=true;if(!stat&&!producer)fail('Missing input: '+inp)}
 if(!dirty)return {dirty:false,phony:false};
 if(dry){console.log(cmd);return {dirty:true,phony:false}}
 await acquire();try{if(failed)throw new Error('Build stopped');console.log(cmd);await runCommand(cmd);let deps=[];const depfile=ctx.value('depfile');if(depfile){const data=fs.readFileSync(depfile,'utf8');const colon=data.indexOf(':');if(colon<0)fail('Invalid depfile '+depfile);deps=data.slice(colon+1).trim().split(/\s+/).filter(Boolean).map(norm)}state[key(e)]={command:cmd,deps};fs.writeFileSync(stateFile,JSON.stringify(state));return {dirty:true,phony:false}}catch(err){failed=true;throw err}finally{release()}
 })();promises.set(e,p);return p}
try{await Promise.all(targets.map(t=>build(outputs.get(t))))}catch(e){console.error(e.message);process.exitCode=1}
