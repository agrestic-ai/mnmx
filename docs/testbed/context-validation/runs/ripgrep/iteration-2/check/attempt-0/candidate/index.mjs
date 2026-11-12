#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

const opt = {patterns: [], globs: [], before: 0, after: 0, context: 0};
const positionals = [];
function fail(message) { throw new Error(message); }
function parse(args) {
  const takes = {e:'pattern', g:'glob', A:'after', B:'before', C:'context'};
  const toggles = {i:'insensitive',v:'invert',w:'word',x:'whole',F:'fixed',n:'number',c:'count',l:'files',H:'withFilename',I:'noFilename',o:'only',q:'quiet',a:'text'};
  const longs = {'ignore-case':'insensitive','invert-match':'invert','word-regexp':'word','line-regexp':'whole','fixed-strings':'fixed','line-number':'number','count':'count','files-with-matches':'files','files-without-match':'without','with-f-filename':'withFilename','with-filename':'withFilename','no-filename':'noFilename','only-matching':'only','quiet':'quiet','text':'text','hidden':'hidden','no-ignore':'noIgnore'};
  const values = {'regexp':'pattern','glob':'glob','after-context':'after','before-context':'before','context':'context','sort':'sort','color':'color'};
  const ignored = new Set(['no-heading','no-config','no-ignore-global','no-ignore-parent','no-mmap']);
  function setValue(k,v) { if(v===undefined) fail('Missing option value'); if(k==='pattern') opt.patterns.push(v); else if(k==='glob') opt.globs.push(v); else if(['after','before','context'].includes(k)) { if(!/^\d+$/.test(v)) fail('Invalid context'); opt[k]=Number(v); opt[k+'Set']=true; } else if((k==='sort'&&v!=='path')||(k==='color'&&v!=='never')) fail('Unsupported option value'); }
  let end=false;
  for(let i=0;i<args.length;i++) {
    let a=args[i];
    if(!end && a==='--') {end=true;continue;}
    if(!end && a.startsWith('--')) {
      let [name,...rest]=a.slice(2).split('='); let val=rest.length?rest.join('='):undefined;
      if(Object.hasOwn(values,name)) { if(val===undefined) val=args[++i]; setValue(values[name],val); }
      else if(Object.hasOwn(longs,name) && val===undefined) {let k=longs[name];opt[k]=true;if(k==='withFilename') opt.noFilename=false;if(k==='noFilename') opt.withFilename=false;}
      else if(ignored.has(name)&&val===undefined) {} else fail('Unknown option: '+a);
    } else if(!end && a.startsWith('-') && a!=='-') {
      for(let j=1;j<a.length;j++) {let c=a[j]; if(Object.hasOwn(takes,c)) {let v=a.slice(j+1); if(!v) v=args[++i]; setValue(takes[c],v); break;} else if(Object.hasOwn(toggles,c)) {let k=toggles[c];opt[k]=true;if(k==='withFilename') opt.noFilename=false;if(k==='noFilename') opt.withFilename=false;} else fail('Unknown option: -'+c);}
    } else positionals.push(a);
  }
  if(!opt.patterns.length) {if(!positionals.length) fail('Missing pattern');opt.patterns.push(positionals.shift());}
  if(!opt.beforeSet) opt.before=opt.context;
  if(!opt.afterSet) opt.after=opt.context;
}
const word='[\\p{L}\\p{M}\\p{Nd}\\p{Pc}\\u200c\\u200d]';
const wordRe=new RegExp('^'+word+'$','u');
function transform(s) {
  if(opt.fixed) return s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  // JS's Unicode mode lacks Rust regex's Unicode-aware shorthand classes.
  let out='', inClass=false;
  for(let i=0;i<s.length;i++) {
    let c=s[i];
    if(c==='\\' && i+1<s.length) { let n=s[++i];
      if(n==='d') out+=inClass?'\\p{Nd}':'[\\p{Nd}]';
      else if(n==='D') out+='[^\\p{Nd}]';
      else if(n==='w') out+=inClass?word.slice(1,-1):word;
      else if(n==='W') out+='[^'+word.slice(1,-1)+']';
      else if(n==='b'&&!inClass) out+='(?:(?<='+word+')(?!'+word+')|(?<!'+word+')(?='+word+'))';
      else if(n==='B'&&!inClass) out+='(?:(?<='+word+')(?='+word+')|(?<!'+word+')(?!'+word+'))';
      else if((n==='p'||n==='P') && s[i+1]==='{') {let end=s.indexOf('}',i+2); if(end<0) {out+='\\'+n;continue;} let prop=s.slice(i+2,end); if(!prop.includes('=') && /^(Greek|Latin|Cyrillic|Arabic|Han|Hebrew|Hiragana|Katakana)$/.test(prop)) prop='Script='+prop;out+='\\'+n+'{'+prop+'}';i=end;}
      else out+='\\'+n;
    } else {if(c==='[') inClass=true; else if(c===']') inClass=false; if(!inClass&&c==='^') out+='(?<![\\s\\S])'; else if(!inClass&&c==='$') out+='(?![\\s\\S])'; else out+=c;}
  }
  return out;
}
function compile() {return opt.patterns.map(p=>{let src=transform(p); if(opt.whole) src='(?<![\\s\\S])(?:'+src+')(?![\\s\\S])'; if(opt.word) src='(?<!'+word+')(?:'+src+')(?!'+word+')'; return new RegExp(src,'gu'+(opt.insensitive?'i':'')+'s');});}
function isWord(s) {return !!s && wordRe.test(s);}
function prevChar(s,i) {return Array.from(s.slice(0,i)).at(-1)||'';}
function nextChar(s,i) {return Array.from(s.slice(i))[0]||'';}
function matches(line,regexes) {
  let all=[];
  for(let order=0;order<regexes.length;order++) {let re=regexes[order];re.lastIndex=0;let m;
    while((m=re.exec(line))) {let start=m.index,end=start+m[0].length;
      if((!opt.whole||(start===0&&end===line.length)) && (!opt.word||(!isWord(prevChar(line,start))&&!isWord(nextChar(line,end))))) all.push({start,end,value:m[0],order});
      if(m[0].length===0) { if(re.lastIndex>=line.length) break; re.lastIndex+=line.codePointAt(re.lastIndex)>0xffff?2:1; }
    }
  }
  all.sort((a,b)=>a.start-b.start||a.order-b.order);
  return all;
}
function globRegex(glob) {
  let out='';
  for(let i=0;i<glob.length;i++) {let c=glob[i];
    if(c==='*') {if(glob[i+1]==='*') {i++; if(glob[i+1]==='/') {i++;out+='(?:.*/)?';} else out+='.*';} else out+='[^/]*';}
    else if(c==='?') out+='[^/]';
    else if(c==='[') {let e=glob.indexOf(']',i+1);if(e>=0) {out+=glob.slice(i,e+1);i=e;}else out+='\\[';}
    else out+=c.replace(/[.()+^${}|\\]/g,'\\$&');
  }
  try{return new RegExp('^'+out+'$');}catch{return /^$/;}
}
function makeRule(raw,base='',kind='glob') {
  let neg=raw.startsWith('!'); if(neg) raw=raw.slice(1);
  let dir=raw.endsWith('/'); if(dir) raw=raw.slice(0,-1);
  let rooted=raw.startsWith('/');if(rooted) raw=raw.slice(1);
  return {neg,dir,base,rooted,slash:raw.includes('/'),re:globRegex(raw),kind};
}
function ruleMatches(rule,rel,isDir) {
  if(rule.dir&&!isDir) return false;
  if(rule.base) {if(!rel.startsWith(rule.base+'/')) return false;rel=rel.slice(rule.base.length+1);}
  if(rule.rooted||rule.slash) return rule.re.test(rel);
  return rule.re.test(rel.split('/').at(-1));
}
function readRules(dir,rel,name,kind) {
  try {return fs.readFileSync(path.join(dir,name),'utf8').split('\n').map(x=>x.replace(/\r$/,'').replace(/(?<!\\) +$/,'').replace(/\\ /g,' ')).filter(x=>x&&!x.startsWith('#')).map(x=>makeRule(x,rel,kind));}catch{return [];}
}
function findGit(dir) {for(let d=path.resolve(dir);;) {if(fs.existsSync(path.join(d,'.git'))) return true;let p=path.dirname(d);if(p===d)return false;d=p;}}
function* walk(root,display) {
  const git=findGit(root);const cmd=opt.globs.map(g=>makeRule(g));
  function* visit(dir,rel,ign,gitign) {
    if(!opt.noIgnore) {ign=[...ign,...readRules(dir,rel,'.ignore','ignore')];if(git) gitign=[...gitign,...readRules(dir,rel,'.gitignore','git')];}
    let entries;try {entries=fs.readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:0);}catch(e){process.stderr.write('Cannot read '+dir+'\n');hadError=true;return;}
    for(const ent of entries) {let child=rel?rel+'/'+ent.name:ent.name;let isDir=ent.isDirectory();if(!isDir&&!ent.isFile())continue;
      if(!opt.hidden&&ent.name.startsWith('.'))continue;
      let ignored=false;
      for(const r of gitign) if(ruleMatches(r,child,isDir)) ignored=!r.neg;
      for(const r of ign) if(ruleMatches(r,child,isDir)) ignored=!r.neg;
      let decision=null;for(const r of cmd) if(ruleMatches(r,child,isDir)) decision=!r.neg;
      if(decision===false) continue;
      if(ignored&&decision!==true)continue;
      if(isDir) {yield* visit(path.join(dir,ent.name),child,ign,gitign);continue;}
      const includes=cmd.some(r=>!r.neg);
      if(includes && decision!==true) continue;
      yield {file:path.join(dir,ent.name),label:display?display.replace(/\/$/,'')+'/'+child:child,recursive:true};
    }
  }
  yield* visit(root,'',[],[]);
}
let hadError=false;
function* operands(paths) {
  for(const p of paths) {
    if(p==='-') {yield {file:'-',label:'<stdin>',recursive:false};continue;}
    let stat;try {stat=fs.statSync(p);}catch(e){hadError=true;process.stderr.write('Cannot access '+p+'\n');continue;}
    if(stat.isDirectory()) yield* walk(p,p==='.'?'.':p);
    else if(stat.isFile()) yield {file:p,label:p,recursive:false};
    else {hadError=true;process.stderr.write('Cannot read '+p+'\n');}
  }
}
function* implicitWalk() {yield* walk('.', '');}
function renderLine(label,n,content,selected,prefix) {let sep=selected?':':'-';return (prefix?label+sep:'')+(opt.number?n+sep:'')+content+'\n';}
function main() {
  parse(process.argv.slice(2)); let regexes=compile();
  let implicit=positionals.length===0 && process.stdin.isTTY;
  let paths=positionals.length?positionals:(implicit?[]:['-']);
  let prefix=opt.withFilename||(!opt.noFilename&&(implicit||paths.length>1||(paths.length===1&&paths[0]!=='-'&&(()=>{try{return fs.statSync(paths[0]).isDirectory();}catch{return false;}})())));
  if(opt.noFilename) prefix=false;
  let any=false, printedGroup=false, stdin;
  for(const item of implicit?implicitWalk():operands(paths)) {
    let data;try {if(item.file==='-') {if(stdin===undefined) stdin=fs.readFileSync(0);data=stdin;} else data=fs.readFileSync(item.file);}catch(e){hadError=true;process.stderr.write('Cannot read '+item.label+'\n');continue;}
    if(item.recursive&&!opt.text&&data.includes(0))continue;
    let str=data.toString('utf8');let lines=str===''?[]:str.split('\n');if(lines.at(-1)===''&&str.endsWith('\n'))lines.pop();
    let results=lines.map(s=>matches(s,regexes));let selected=results.map(x=>opt.invert?!x.length:!!x.length);let count=selected.filter(Boolean).length;
    let qualifies=opt.without?count===0:count>0;
    if(qualifies) any=true;
    if(opt.quiet&&qualifies)return 0;
    if(opt.files||opt.without) {if(qualifies)process.stdout.write(item.label+'\n');continue;}
    if(opt.count) {if(count)process.stdout.write((prefix?item.label+':':'')+count+'\n');continue;}
    if(!count)continue;
    let ranges=[];for(let i=0;i<lines.length;i++)if(selected[i]) {let start=Math.max(0,i-opt.before),end=Math.min(lines.length-1,i+opt.after);let last=ranges.at(-1);if(last&&start<=last[1]+1)last[1]=Math.max(last[1],end);else ranges.push([start,end]);}
    for(const [start,end] of ranges) {if((opt.before||opt.after)&&printedGroup)process.stdout.write('--\n');printedGroup=true;
      for(let i=start;i<=end;i++) {if(selected[i]&&opt.only&&!opt.invert) {let endpos=0;for(const m of results[i]) {if(m.start<endpos||m.start===m.end)continue;process.stdout.write(renderLine(item.label,i+1,m.value,true,prefix));endpos=m.end;}}else process.stdout.write(renderLine(item.label,i+1,lines[i],selected[i],prefix));}
    }
  }
  return hadError?2:any?0:1;
}
try {process.exitCode=main();} catch(e) {process.stderr.write((e.message||String(e))+'\n');process.exitCode=2;}
