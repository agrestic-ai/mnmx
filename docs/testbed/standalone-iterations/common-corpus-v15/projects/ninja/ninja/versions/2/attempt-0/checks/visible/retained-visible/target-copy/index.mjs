import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';

const cwd=process.cwd();
const norm=s=>path.posix.normalize(s);
let file='build.ninja', jobs=1, dry=false, targets=[];
try {
  const args=process.argv.slice(2);
  for(let i=0;i<args.length;i++) {
    const a=args[i];
    if(a==='-f') file=args[++i]; else if(a.startsWith('-f')&&a.length>2) file=a.slice(2);
    else if(a==='-j') jobs=Number(args[++i]); else if(a.startsWith('-j')&&a.length>2) jobs=Number(a.slice(2));
    else if(a==='-n') dry=true; else if(a.startsWith('-')) throw Error(`Unknown option ${a}`); else targets.push(norm(a));
  }
  if(!Number.isInteger(jobs)||jobs<1) throw Error('Invalid job count');
  const globals={}, rules={}, edges=[], outputs=new Map(), defaults=[];
  function expand(s, lookup) { return s.replace(/\$(?:\{([^}]+)\}|([\w-]+)|(.))/g,(_,a,b,c)=>a||b ? (lookup(a||b)??'') : (c==='$'?'$':c||'')); }
  const globalExpand=s=>expand(s,n=>globals[n]??'');
  let context=null;
  for(const raw of fs.readFileSync(file,'utf8').split(/\r?\n/)) {
    if(!raw.trim()||/^\s*#/.test(raw)) continue;
    if(/^\s/.test(raw)) {
      const m=raw.trim().match(/^([\w-]+)\s*=\s*(.*)$/); if(!m||!context) throw Error('Invalid binding');
      context[m[1]]=m[2]; continue;
    }
    context=null;
    let m;
    if((m=raw.match(/^rule\s+(\S+)\s*$/))) { context=rules[m[1]]={}; }
    else if((m=raw.match(/^build\s+(.+?):\s*(\S+)(?:\s+(.*))?$/))) {
      const outs=globalExpand(m[1]).trim().split(/\s+/).map(norm); const tokens=globalExpand(m[3]||'').trim().split(/\s+/).filter(Boolean);
      let type='explicit'; const e={outs,rule:m[2],explicit:[],implicit:[],order:[],vars:{}};
      for(const t of tokens) { if(t==='|') type='implicit'; else if(t==='||') type='order'; else e[type].push(norm(t)); }
      for(const o of outs) { if(outputs.has(o)) throw Error(`Duplicate output ${o}`); outputs.set(o,e); }
      edges.push(e); context=e.vars;
    } else if((m=raw.match(/^default\s+(.+)$/))) defaults.push(...globalExpand(m[1]).trim().split(/\s+/).map(norm));
    else if((m=raw.match(/^([\w-]+)\s*=\s*(.*)$/))) globals[m[1]]=globalExpand(m[2]);
    else throw Error(`Invalid manifest line: ${raw}`);
  }
  for(const e of edges) if(e.rule!=='phony'&&!rules[e.rule]) throw Error(`Unknown rule ${e.rule}`);
  const stateFile=path.join(cwd,'.rebuild-state.json'); let state={}; try { state=JSON.parse(fs.readFileSync(stateFile,'utf8')); } catch {}
  const key=e=>e.outs.join('\0');
  function value(e,name,stack=new Set()) {
    if(name==='in') return e.explicit.join(' '); if(name==='out') return e.outs.join(' ');
    if(stack.has(name)) return ''; const next=new Set(stack); next.add(name);
    if(Object.hasOwn(e.vars,name)) return expand(e.vars[name],n=>value(e,n,next));
    return globals[name]??'';
  }
  function binding(e,name) { const s=rules[e.rule]?.[name]??''; return expand(s,n=>value(e,n)); }
  function stat(p) { try { return fs.statSync(p).mtimeMs; } catch { return null; } }
  function depList(e) { const prev=state[key(e)]; return Array.isArray(prev?.deps)?prev.deps:[]; }
  if(!targets.length) { if(defaults.length) targets=defaults; else { const consumed=new Set(edges.flatMap(e=>[...e.explicit,...e.implicit,...e.order,...depList(e)])); targets=edges.flatMap(e=>e.outs.filter(o=>!consumed.has(o))); if(!targets.length&&edges.length) throw Error('No root targets; possible dependency cycle'); } }
  for(const t of targets) if(!outputs.has(t)) throw Error(`Unknown target: ${t}`);
  // Validate the entire reachable graph before scheduling any commands.
  const marks=new Map();
  function validate(e) { if(marks.get(e)===1) throw Error('Dependency cycle'); if(marks.get(e)===2) return; marks.set(e,1);
    for(const p of [...e.explicit,...e.implicit,...e.order,...depList(e)]) { const producer=outputs.get(p); if(producer) validate(producer); else if(stat(p)===null && !depList(e).includes(p)) throw Error(`Missing input: ${p}`); }
    marks.set(e,2);
  }
  for(const t of targets) validate(outputs.get(t));
  let active=0, queue=[]; let failed=false;
  async function acquire() { if(active>=jobs) await new Promise(r=>queue.push(r)); active++; }
  function release() { active--; if(queue.length) queue.shift()(); }
  const promises=new Map();
  function build(e) { if(promises.has(e)) return promises.get(e); const p=(async()=>{
    const all=[...new Set([...e.explicit,...e.implicit,...e.order,...depList(e)])];
    const results=await Promise.all(all.map(async p=>{let producer=outputs.get(p); if(producer) return [p,await build(producer)]; return [p,{dirty:false}];}));
    const result=new Map(results);
    if(e.rule==='phony') { const missing=e.outs.every(o=>stat(o)===null); const dirty=(!all.length&&missing)||all.some(p=>result.get(p)?.dirty); return {dirty, phony:true, time:Math.max(0,...all.map(p=>stat(p)||result.get(p)?.time||0))}; }
    const command=binding(e,'command'); if(!command) throw Error(`Missing command for ${e.outs[0]}`);
    const outTimes=e.outs.map(stat); const oldest=Math.min(...outTimes.map(t=>t??-Infinity));
    const normal=[...e.explicit,...e.implicit,...depList(e)];
    let dirty=outTimes.some(t=>t===null)||state[key(e)]?.command!==command;
    for(const p of normal) { const r=result.get(p); const t=stat(p); if(t===null&&!outputs.has(p)) { if(depList(e).includes(p)) { dirty=true; continue; } throw Error(`Missing input: ${p}`); } if((r?.phony&&r.dirty)||(dry&&r?.dirty)||(t??r?.time??0)>oldest) dirty=true; }
    if(!dirty) return {dirty:false};
    if(dry) { console.log(command); return {dirty:true}; }
    await acquire();
    try { if(failed) throw Error('Build stopped'); console.log(command); await new Promise((resolve,reject)=>{ const child=spawn(command,{cwd,shell:true,stdio:'inherit'}); child.on('error',reject); child.on('close',code=>code===0?resolve():reject(Error(`Command failed (${code}): ${command}`))); });
      let deps=[]; const depfile=binding(e,'depfile'); if(depfile) { try { const data=fs.readFileSync(depfile,'utf8'); const colon=data.indexOf(':'); if(colon>=0) deps=data.slice(colon+1).trim().split(/\s+/).filter(Boolean).map(norm); } catch {} }
      state[key(e)]={command,deps}; fs.writeFileSync(stateFile,JSON.stringify(state)); return {dirty:true};
    } catch(err) { failed=true; throw err; } finally { release(); }
  })(); promises.set(e,p); return p; }
  await Promise.all(targets.map(t=>build(outputs.get(t))));
} catch(e) { console.error(e.message||String(e)); process.exitCode=1; }
