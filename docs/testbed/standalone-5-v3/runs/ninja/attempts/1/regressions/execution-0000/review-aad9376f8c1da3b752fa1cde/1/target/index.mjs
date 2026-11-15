#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';

const cwd = process.cwd();
const norm = s => path.posix.normalize(s.replace(/^\.\//, ''));
let manifest = 'build.ninja', jobs = 1, dry = false, targets = [];
try {
  for (let i=2;i<process.argv.length;i++) {
    let a=process.argv[i];
    if (a==='-f') manifest=process.argv[++i];
    else if (a==='-j') jobs=Number(process.argv[++i]);
    else if (a.startsWith('-j') && a.length>2) jobs=Number(a.slice(2));
    else if (a==='-n') dry=true;
    else if (a.startsWith('-')) throw Error(`unknown option ${a}`);
    else targets.push(norm(a));
  }
  if (!Number.isInteger(jobs)||jobs<1||!manifest) throw Error('invalid arguments');
  const globals=Object.create(null), rules=new Map(), edges=[], producers=new Map(), defaults=[];
  const expand=(s, lookup)=>s.replace(/\$\{([^}]+)\}|\$([A-Za-z0-9_-]+)/g, (_,a,b)=>lookup(a||b) ?? '');
  const globalExpand=s=>expand(s,k=>globals[k] ?? '');
  let current=null;
  for (const raw of fs.readFileSync(manifest,'utf8').split(/\r?\n/)) {
    if (!raw.trim() || raw.trimStart().startsWith('#')) continue;
    if (/^\s/.test(raw)) {
      const m=raw.trim().match(/^([\w-]+)\s*=\s*(.*)$/);
      if (!m || !current) throw Error(`invalid binding: ${raw}`);
      current.bindings[m[1]]=m[2]; continue;
    }
    current=null;
    let m;
    if ((m=raw.match(/^rule\s+(\S+)\s*$/))) { current={bindings:Object.create(null)}; rules.set(m[1],current); }
    else if ((m=raw.match(/^build\s+(.+?):\s*(\S+)(?:\s+(.*))?$/))) {
      const outs=globalExpand(m[1]).trim().split(/\s+/).filter(Boolean).map(norm);
      const tokens=globalExpand(m[3]||'').trim().split(/\s+/).filter(Boolean);
      let mode='explicit'; const inputs={explicit:[],implicit:[],order:[]};
      for (const token of tokens) { if(token==='|') mode='implicit'; else if(token==='||') mode='order'; else inputs[mode].push(norm(token)); }
      current={outs,rule:m[2],inputs,bindings:Object.create(null)}; edges.push(current);
      for(const o of outs) { if(producers.has(o)) throw Error(`duplicate output ${o}`); producers.set(o,current); }
    } else if ((m=raw.match(/^default\s+(.+)$/))) defaults.push(...globalExpand(m[1]).trim().split(/\s+/).map(norm));
    else if ((m=raw.match(/^([\w-]+)\s*=\s*(.*)$/))) globals[m[1]]=globalExpand(m[2]);
    else throw Error(`invalid statement: ${raw}`);
  }
  const stateFile=path.join(cwd,'.ninja-rebuild-state.json');
  let state=Object.create(null); try { state=Object.assign(Object.create(null), JSON.parse(fs.readFileSync(stateFile,'utf8'))); } catch {}
  if (!state || typeof state!=='object' || Array.isArray(state)) state=Object.create(null);
  const key=e=>e.outs.join('\0');
  const binding=(e,name)=>{
    const rule=rules.get(e.rule); const resolving=new Set();
    const lookup=k=>{
      if(k==='in') return e.inputs.explicit.join(' ');
      if(k==='out') return e.outs.join(' ');
      if(resolving.has(k)) return '';
      if(Object.hasOwn(e.bindings,k)) { resolving.add(k); const v=expand(e.bindings[k],lookup); resolving.delete(k); return v; }
      return globals[k] ?? '';
    };
    const value=Object.hasOwn(e.bindings,name)?e.bindings[name]:rule?.bindings[name];
    return value===undefined?'':expand(value,lookup);
  };
  const stat=p=>{try{return fs.statSync(p).mtimeMs;}catch{return null;}};
  if (!targets.length) {
    if(defaults.length) targets=defaults;
    else { const used=new Set(edges.flatMap(e=>[...e.inputs.explicit,...e.inputs.implicit,...e.inputs.order])); targets=edges.flatMap(e=>e.outs.filter(o=>!used.has(o))); if(!targets.length && edges.length) throw Error('dependency cycle or no root targets'); }
  }
  for(const t of targets) if(!producers.has(t)) throw Error(`unknown target ${t}`);
  // Construct the reachable graph, including dependencies saved from depfiles.
  const marks=new Map(), reachable=[];
  function visit(e) {
    if(marks.get(e)===1) throw Error('dependency cycle');
    if(marks.get(e)===2) return;
    marks.set(e,1);
    if(e.rule!=='phony'&&!rules.has(e.rule)) throw Error(`unknown rule ${e.rule}`);
    const saved=state[key(e)]?.deps; e.discovered=Array.isArray(saved)?saved:[];
    e.all=[...e.inputs.explicit,...e.inputs.implicit,...e.inputs.order,...e.discovered];
    for(const p of e.all) { const dep=producers.get(p); if(dep) visit(dep); else if(stat(p)===null && !e.discovered.includes(p)) throw Error(`missing input ${p}`); }
    marks.set(e,2); reachable.push(e);
  }
  targets.forEach(t=>visit(producers.get(t)));
  let active=0, failed=null; const promises=new Map();
  const queue=[];
  function acquire(){return new Promise(resolve=>{queue.push(resolve); pump();});}
  function pump(){while(active<jobs&&queue.length){active++;queue.shift()();}}
  function release(){active--;pump();}
  async function run(e) {
    if(promises.has(e)) return promises.get(e);
    const promise=(async()=>{
      const deps=[...new Set(e.all.map(p=>producers.get(p)).filter(Boolean))];
      const results=await Promise.all(deps.map(run));
      if(failed) throw failed;
      const outputTimes=e.outs.map(stat), missing=outputTimes.some(t=>t===null);
      const relevant=[...e.inputs.explicit,...e.inputs.implicit,...e.discovered];
      let newest=-Infinity, forced=false;
      for(const p of relevant){const dep=producers.get(p), result=dep&&await run(dep), t=stat(p); if(t!==null) newest=Math.max(newest,t); if(result?.force || result?.changed) forced=true; if(dep?.rule==='phony') newest=Math.max(newest,result.time); if(t===null&&!dep) forced=true;}
      if(e.rule==='phony') {
        const absentInputless=!e.all.length&&missing;
        return {changed:forced||absentInputless||results.some(x=>x.changed),force:forced||absentInputless, time:newest};
      }
      // A phony's transitive timestamps participate in dirtiness.
      for(const p of relevant){const dep=producers.get(p); if(dep?.rule==='phony'){const r=await run(dep); newest=Math.max(newest,r.time); if(r.force) forced=true;}}
      const cmd=binding(e,'command'); if(!cmd) throw Error(`missing command for ${e.rule}`);
      const old=state[key(e)];
      const dirty=missing || forced || newest>Math.min(...outputTimes) || !old || old.command!==cmd;
      if(!dirty) return {changed:false,force:false,time:Math.max(...outputTimes)};
      console.log(cmd);
      if(dry) return {changed:true,force:true,time:newest};
      delete state[key(e)];
      fs.writeFileSync(stateFile,JSON.stringify(state));
      await acquire();
      if(failed){release();throw failed;}
      try {
        const code=await new Promise((resolve,reject)=>{const child=spawn(cmd,{cwd,shell:true,stdio:'inherit'});child.on('error',reject);child.on('close',(code,signal)=>resolve(signal?1:code));});
        if(code!==0) throw Error(`command failed (${code}): ${cmd}`);
        let discovered=[]; const depfile=binding(e,'depfile');
        if(depfile) { const data=fs.readFileSync(depfile,'utf8'); const colon=data.indexOf(':'); if(colon<0) throw Error(`invalid depfile ${depfile}`); discovered=data.slice(colon+1).trim().split(/\s+/).filter(Boolean).map(norm); }
        state[key(e)]={command:cmd,deps:discovered};
        fs.writeFileSync(stateFile,JSON.stringify(state));
        return {changed:true,force:false,time:Math.max(...e.outs.map(p=>stat(p)??-Infinity))};
      } catch(err){failed=err;throw err;} finally {release();}
    })(); promises.set(e,promise); return promise;
  }
  await Promise.all(targets.map(t=>run(producers.get(t))));
} catch(e) { console.error(e.message||String(e)); process.exitCode=1; }
