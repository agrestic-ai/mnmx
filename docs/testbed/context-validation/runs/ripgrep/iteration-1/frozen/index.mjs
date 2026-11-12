#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

class CliError extends Error {}
const opt = {patterns: [], globs: [], paths: [], before: 0, after: 0};
function number(v, flag) { if (!/^\d+$/.test(v ?? '')) throw new CliError(`invalid value for ${flag}`); return Number(v); }
function parse(argv) {
  let end = false;
  const need = (i, flag) => { if (i + 1 >= argv.length) throw new CliError(`missing value for ${flag}`); return argv[i + 1]; };
  const flags = {i:'insensitive',v:'invert',w:'word',x:'whole',F:'fixed',n:'lineNumber',c:'count',l:'list',H:'withFilename',I:'noFilename',o:'only',q:'quiet',a:'text'};
  const longs = {'ignore-case':'insensitive','invert-match':'invert','word-regexp':'word','line-regexp':'whole','fixed-strings':'fixed','line-number':'lineNumber','count':'count','files-with-matches':'list','files-without-match':'without','with-filename':'withFilename','no-filename':'noFilename','only-matching':'only','quiet':'quiet','text':'text','hidden':'hidden','no-ignore':'noIgnore'};
  let positional=[];
  for (let i=0;i<argv.length;i++) {
    let a=argv[i];
    if (!end && a==='--') {end=true;continue;}
    if (!end && a.startsWith('--')) {
      let [name,...rest]=a.slice(2).split('='); let value=rest.length ? rest.join('=') : undefined;
      if (name in longs) {opt[longs[name]]=true; if(name==='with-filename') opt.noFilename=false; if(name==='no-filename') opt.withFilename=false; continue;}
      if (['no-heading','no-config','no-ignore-global','no-ignore-parent','no-mmap'].includes(name)) continue;
      if (['regexp','glob','after-context','before-context','context','sort','color'].includes(name)) {
        if(value===undefined) value=need(i++,a);
        if(name==='regexp') opt.patterns.push(value); else if(name==='glob') opt.globs.push(value); else if(name==='after-context') opt.after=number(value,a); else if(name==='before-context') opt.before=number(value,a); else if(name==='context') opt.before=opt.after=number(value,a); else if(name==='sort') {if(value!=='path') throw new CliError('unsupported sort'); opt.sort=true;} else if(name==='color' && value!=='never') throw new CliError('unsupported color');
        continue;
      }
      throw new CliError(`unknown option: ${a}`);
    }
    if (!end && a.startsWith('-') && a !== '-') {
      for(let j=1;j<a.length;j++) {
        let ch=a[j];
        if(ch in flags) {opt[flags[ch]]=true; if(ch==='H') opt.noFilename=false; if(ch==='I') opt.withFilename=false; continue;}
        if('e gABC'.replace(' ','').includes(ch)) {
          let value=a.slice(j+1); if(!value) value=need(i++,`-${ch}`);
          if(ch==='e') opt.patterns.push(value); else if(ch==='g') opt.globs.push(value); else if(ch==='A') opt.after=number(value,'-A'); else if(ch==='B') opt.before=number(value,'-B'); else opt.before=opt.after=number(value,'-C');
          break;
        }
        throw new CliError(`unknown option: -${ch}`);
      }
      continue;
    }
    positional.push(a);
  }
  if(!opt.patterns.length) {if(!positional.length) throw new CliError('pattern required'); opt.patterns.push(positional.shift());}
  opt.paths=positional;
}
const escapeRegex = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function compile() {
  try {
    return opt.patterns.map(p => {
      let src=opt.fixed ? escapeRegex(p) : p;
      if(opt.word) src=`(?<![\\p{L}\\p{N}\\p{M}\\p{Pc}])(?:${src})(?![\\p{L}\\p{N}\\p{M}\\p{Pc}])`;
      if(opt.whole) src=`^(?:${src})$`;
      return new RegExp(src, opt.insensitive ? 'giu' : 'gu');
    });
  } catch(e) {throw new CliError(`invalid regex: ${e.message}`);}
}
// Translate the relevant gitignore/glob syntax to path-aware regular expressions.
function globRegex(glob, basenameAnywhere=true) {
  let anchored=glob.startsWith('/'); if(anchored) glob=glob.slice(1);
  let hasSlash=glob.includes('/'), out='';
  for(let i=0;i<glob.length;i++) {
    const c=glob[i];
    if(c==='*') { if(glob[i+1]==='*') {i++; if(glob[i+1]==='/') {i++;out+='(?:.*/)?';} else out+='.*';} else out+='[^/]*'; }
    else if(c==='?') out+='[^/]';
    else if(c==='[') {let j=glob.indexOf(']',i+1); if(j<0) out+='\\['; else {let cls=glob.slice(i+1,j); if(cls.startsWith('!')) cls='^'+cls.slice(1); out+='['+cls+']';i=j;}}
    else if(c==='\\' && i+1<glob.length) out+=escapeRegex(glob[++i]);
    else out+=escapeRegex(c);
  }
  return new RegExp((!anchored && basenameAnywhere && !hasSlash ? '(?:^|/)' : '^')+out+'$');
}
function loadRules(dir, filename) {
  try {return fs.readFileSync(path.join(dir,filename),'utf8').split(/\r?\n/).filter(x=>x && !x.startsWith('#')).map(line=>{
    let neg=line.startsWith('!'); if(neg) line=line.slice(1); let directory=line.endsWith('/'); if(directory) line=line.slice(0,-1);
    return {base:dir,neg,directory,re:globRegex(line)};
  });} catch {return [];}
}
function ignored(full, isDir, rules) {
  let ignored=false;
  for(const r of rules) {
    let rel=path.relative(r.base,full).split(path.sep).join('/');
    if(rel.startsWith('../') || rel==='..') continue;
    let parts=rel.split('/');
    for(let i=1;i<=parts.length;i++) {
      let sub=parts.slice(0,i).join('/'); let isDirectory=i<parts.length || isDir;
      if((!r.directory || isDirectory) && r.re.test(sub)) {ignored=!r.neg; break;}
    }
  }
  return ignored;
}
const globRules=()=>opt.globs.map(g=>({neg:g.startsWith('!'), re:globRegex(g.startsWith('!')?g.slice(1):g)}));
function allowedGlob(display, globs) {
  if(!globs.length) return true;
  let p=display.replace(/^\.\//,'').replace(/\\/g,'/');
  let allowed=!globs.some(g=>!g.neg);
  for(const g of globs) if(g.re.test(p) || g.re.test(path.basename(p))) allowed=!g.neg;
  return allowed;
}
function findGit(dir) {let d=path.resolve(dir); while(true) {if(fs.existsSync(path.join(d,'.git'))) return true; let p=path.dirname(d);if(p===d)return false;d=p;}}
function collect() {
  let files=[], errors=[]; const globs=globRules();
  function walk(display, rules, git) {
    let entries; try {entries=fs.readdirSync(display,{withFileTypes:true}).sort((a,b)=>a.name < b.name ? -1 : a.name > b.name ? 1 : 0);} catch(e) {errors.push(`${display}: ${e.message}`);return;}
    const abs=path.resolve(display); git=git || fs.existsSync(path.join(abs,'.git'));
    if(!opt.noIgnore) {rules=[...rules,...(git?loadRules(abs,'.gitignore'):[]),...loadRules(abs,'.ignore')];}
    for(const ent of entries) {
      if(ent.name==='.git' || (!opt.hidden && ent.name.startsWith('.'))) continue;
      let name=display==='.' ? './'+ent.name : display.replace(/\/$/,'')+'/'+ent.name; let full=path.resolve(name);
      if(!opt.noIgnore && ignored(full,ent.isDirectory(),rules)) continue;
      if(ent.isDirectory()) walk(name,rules,git);
      else if(ent.isFile() && allowedGlob(name,globs)) files.push({name,recursive:true});
    }
  }
  for(const p of opt.paths) {
    if(p==='-') {files.push({name:'<stdin>',stdin:true});continue;}
    try {let s=fs.statSync(p); if(s.isDirectory()) walk(p,[],findGit(p)); else if(s.isFile() && allowedGlob(p,globs)) files.push({name:p}); else if(!s.isFile()) errors.push(`${p}: not a regular file`);} catch(e) {errors.push(`${p}: ${e.message}`);}
  }
  return {files,errors};
}
function matchingParts(line, regexes) {
  let parts=[];
  for(const re of regexes) {re.lastIndex=0; let m; while((m=re.exec(line))) {if(m[0].length) parts.push({start:m.index,end:m.index+m[0].length,text:m[0]}); else {if(re.lastIndex>=line.length) break; let n=line.codePointAt(re.lastIndex)>0xffff?2:1; re.lastIndex+=n;}}}
  parts.sort((a,b)=>a.start-b.start || b.end-a.end); let selected=[], end=-1; for(const m of parts) if(m.start>=end) {selected.push(m);end=m.end;} return selected;
}
function testLine(line, regexes) {return regexes.some(re=>{re.lastIndex=0;return re.test(line);});}
function linesOf(text) {if(!text.length)return [];let lines=text.split('\n');if(lines.at(-1)==='') lines.pop();return lines.map(l=>l.endsWith('\r')?l.slice(0,-1):l);}
function search(file, text, regexes, showName) {
  if(file.recursive && !opt.text && text.includes('\0')) return {selected:false,out:''};
  const lines=linesOf(text), selected=lines.map(l=>testLine(l,regexes)!==!!opt.invert), count=selected.filter(Boolean).length;
  const hit=opt.without ? count===0 : count>0;
  if(opt.quiet) return {selected:hit,out:''};
  if(opt.list || opt.without) return {selected:hit,out:hit?file.name+'\n':''};
  if(!count) return {selected:false,out:''};
  const prefix=showName?file.name+':':'';
  if(opt.count) return {selected:true,out:prefix+count+'\n'};
  let out='';
  if(opt.only) {
    for(let i=0;i<lines.length;i++) if(selected[i]) for(const m of matchingParts(lines[i],regexes)) out+=prefix+(opt.lineNumber?(i+1)+':':'')+m.text+'\n';
    return {selected:true,out};
  }
  let included=new Array(lines.length).fill(false);
  for(let i=0;i<lines.length;i++) if(selected[i]) for(let j=Math.max(0,i-opt.before);j<=Math.min(lines.length-1,i+opt.after);j++) included[j]=true;
  let last=-2;
  for(let i=0;i<lines.length;i++) if(included[i]) {
    if(last>=0 && i>last+1 && (opt.before || opt.after)) out+='--\n';
    let sep=selected[i]?':':'-';
    out+=(showName?file.name+sep:'')+(opt.lineNumber?(i+1)+sep:'')+lines[i]+'\n';last=i;
  }
  return {selected:true,out};
}
try {
  parse(process.argv.slice(2)); let regexes=compile();
  if(!opt.paths.length) opt.paths=[process.stdin.isTTY?'.':'-'];
  let {files,errors}=collect(); if(opt.sort) files.sort((a,b)=>a.name < b.name ? -1 : a.name > b.name ? 1 : 0); let hasDir=opt.paths.some(p=>{try{return p!=='-'&&fs.statSync(p).isDirectory();}catch{return false;}});
  let showName=opt.withFilename || (!opt.noFilename && (hasDir || files.length>1 || opt.paths.length>1));
  let any=false, output='', stdin;
  for(const file of files) {
    try {let data; if(file.stdin) {if(stdin===undefined) stdin=fs.readFileSync(0,'utf8');data=stdin;} else data=fs.readFileSync(file.name,'utf8');
      let result=search(file,data,regexes,showName); any ||= result.selected; output+=result.out;
    } catch(e) {errors.push(`${file.name}: ${e.message}`);}
  }
  if(output) process.stdout.write(output);
  if(errors.length) {process.stderr.write(errors.join('\n')+'\n');process.exitCode=2;} else process.exitCode=any?0:1;
} catch(e) {process.stderr.write((e.message || String(e))+'\n');process.exitCode=2;}
