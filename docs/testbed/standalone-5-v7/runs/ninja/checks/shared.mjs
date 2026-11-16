import {spawnSync} from 'node:child_process';
import {readFileSync,writeFileSync,mkdtempSync,rmSync,existsSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import assert from 'node:assert/strict';
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const worker=`import {readFileSync,writeFileSync,appendFileSync} from 'node:fs';
const [mode,out,...rest]=process.argv.slice(2);const log=(event)=>appendFileSync('events.jsonl',JSON.stringify({event,out,time:Date.now()})+'\\n');
log('start');
if(mode==='fail'){console.error('intentional worker failure');process.exit(7);}
if(mode==='slow')await new Promise(r=>setTimeout(r,350));
if(mode==='copy')writeFileSync(out,rest.map(p=>readFileSync(p,'utf8')).join('|'));
else if(mode==='multi'){writeFileSync(out,rest[1]);writeFileSync(rest[0],rest[1]);}
else if(mode==='dep'){writeFileSync(out,rest.map(p=>readFileSync(p,'utf8')).join('|'));writeFileSync(out+'.d',out+': '+rest.join(' ')+'\\n');}
else writeFileSync(out,rest.join(' ')||'done');
log('end');`;
export async function run(split,candidate){
 const cases=JSON.parse(readFileSync(new URL(`./${split}-cases.json`,import.meta.url)));
 const rows=[];let home;
 try{home=mkdtempSync(join(tmpdir(),'ninja-probes-'));}catch(e){console.log(JSON.stringify(cases.map(c=>({id:c.id,goalId:c.goalId,entryId:c.entryId,status:'infrastructure',detail:e.message}))));return;}
 try{for(const c of cases){const dir=mkdtempSync(join(home,'case-'));try{
  writeFileSync(join(dir,'worker.mjs'),worker);
  const prefix=split==='visible'?'v':'h';const source=prefix+'source',other=prefix+'other',a=prefix+'a',b=prefix+'b',end=prefix+'end',stamp=prefix+'stamp';
  const text=split==='visible'?'alpha':'beta';
  const put=(name,value)=>writeFileSync(join(dir,name),value);
  const get=name=>readFileSync(join(dir,name),'utf8');
  const events=()=>existsSync(join(dir,'events.jsonl'))?get('events.jsonl').trim().split('\n').filter(Boolean).map(x=>JSON.parse(x)):[];
  const starts=()=>events().filter(x=>x.event==='start');
  let base=`node = ${JSON.stringify(process.execPath)}\nrule copy\n  command = $node worker.mjs copy $out $in\nrule literal\n  command = $node worker.mjs literal $out $value\n  description = write $out\nrule slow\n  command = $node worker.mjs slow $out\nrule bad\n  command = $node worker.mjs fail $out\n`;
  if(split==='heldout')base=base.replaceAll('$node','${node}').replaceAll('$value','${value}');
  let file='build.ninja';const manifest=s=>put(file,base+s+'\n');
  const invoke=(args=[])=>{const r=spawnSync(process.execPath,[resolve(candidate,'index.mjs'),...(file==='build.ninja'?[]:['-f',file]),...args],{cwd:dir,encoding:'utf8',timeout:15000,maxBuffer:2*1024*1024});if(r.error)throw r.error;return r;};
  const ok=(args=[])=>{const r=invoke(args);assert.equal(r.status,0,(r.stderr+r.stdout).slice(-2000));return r;};
  const bad=args=>{const r=invoke(args);assert.notEqual(r.status,0);assert.ok((r.stderr+r.stdout).trim());};
  if(['missing-input','cycle','unknown-target','rootless-cycle'].includes(c.kind)){
   const control=mkdtempSync(join(home,'control-'));try{
    writeFileSync(join(control,'build.ninja'),'rule control\n  command = '+JSON.stringify(process.execPath)+' -e "require(\'fs\').writeFileSync(\'control-out\',\'ok\')"\nbuild control-out: control\n');
    const positive=spawnSync(process.execPath,[resolve(candidate,'index.mjs')],{cwd:control,encoding:'utf8',timeout:15000});assert.equal(positive.status,0,'Positive build control failed; error cannot receive credit');assert.equal(readFileSync(join(control,'control-out'),'utf8'),'ok');
   }finally{rmSync(control,{recursive:true,force:true});}
  }
  switch(c.kind){
   case 'variables':file='custom.ninja';manifest(`value = ${text}\nbuild ${a}: literal\ndefault ${a}`);ok();assert.equal(get(a),text);break;
   case 'edge-override':manifest(`value = ${text}\nbuild ${a}: literal\n  value = edge${text}\nbuild ${b}: literal\ndefault ${a} ${b}`);ok();assert.equal(get(a),'edge'+text);assert.equal(get(b),text);break;
   case 'chain':put(source,text);manifest(`build ${a}: copy ${source}\nbuild ${end}: copy ${a}\ndefault ${end}`);ok();assert.equal(get(end),text);assert.deepEqual(starts().map(x=>x.out),[a,end]);break;
   case 'default-phony':manifest(`value = ${text}\nbuild ${a}: literal\nbuild ${b}: literal\nbuild all: phony ${a}\ndefault all`);ok();assert.equal(get(a),text);assert.equal(existsSync(join(dir,b)),false);assert.equal(existsSync(join(dir,'all')),false);break;
   case 'explicit-target':manifest(`value = ${text}\nbuild ${a}: literal\nbuild ${b}: literal\ndefault ${a}`);ok([b]);assert.equal(get(b),text);assert.equal(existsSync(join(dir,a)),false);break;
   case 'multi-output':put(file,`node = ${JSON.stringify(process.execPath)}\nrule multi\n  command = $node worker.mjs multi $out ${text}\nbuild ${a} ${b}: multi\ndefault ${a} ${b}\n`);ok();assert.equal(get(a),text);assert.equal(get(b),text);assert.equal(starts().length,1);break;
   case 'noop':put(source,text);manifest(`build ${a}: copy ${source}`);ok();const old=starts().length;ok();assert.equal(starts().length,old);break;
   case 'input-change':put(source,text);put(other,'other');manifest(`build ${a}: copy ${source}\nbuild ${b}: copy ${other}\nbuild all: phony ${a} ${b}\ndefault all`);ok();await wait(80);put(source,text+'changed');ok();assert.equal(get(a),text+'changed');assert.equal(starts().filter(x=>x.out===a).length,2);assert.equal(starts().filter(x=>x.out===b).length,1);break;
   case 'missing-output':put(source,text);manifest(`build ${a}: copy ${source}`);ok();rmSync(join(dir,a));ok();assert.equal(get(a),text);assert.equal(starts().length,2);break;
   case 'command-change':manifest(`value = ${text}\nbuild ${a}: literal`);ok();if(split==='heldout'){put(file,get(file).replace('description = write $out','description = different wording'));ok();assert.equal(starts().length,1);}manifest(`value = changed${text}\nbuild ${a}: literal`);ok();assert.equal(get(a),'changed'+text);assert.equal(starts().length,2);break;
   case 'implicit':put(source,text);put(other,'header');manifest(`build ${a}: copy ${source} | ${other}`);ok();assert.equal(get(a),text);await wait(80);put(other,'changedheader');ok();assert.equal(get(a),text);assert.equal(starts().length,2);break;
   case 'order-only':put(source,text);manifest(`value = stamp\nbuild ${stamp}: literal\nbuild ${a}: copy ${source} || ${stamp}\ndefault ${a}`);ok();assert.deepEqual(starts().map(x=>x.out),[stamp,a]);assert.equal(get(a),text);await wait(80);put(stamp,'manuallychanged');ok();assert.equal(starts().length,2);break;
   case 'depfile':put(source,text);put(other,'header');put(file,`node = ${JSON.stringify(process.execPath)}\nrule dep\n  command = $node worker.mjs dep $out ${source} ${other}\n  depfile = $out.d\nbuild ${a}: dep ${source}\n`);ok();assert.equal(get(a),text+'|header');await wait(80);put(other,'changedheader');ok();assert.equal(get(a),text+'|changedheader');assert.equal(starts().length,2);break;
   case 'parallel-two':case 'parallel-one':manifest(`build ${a}: slow\nbuild ${b}: slow\nbuild ${end}: copy ${a} ${b}\ndefault ${end}`);ok(['-j',c.kind==='parallel-one'?'1':'2']);let active=0,peak=0;for(const e of events()){active+=e.event==='start'?1:-1;peak=Math.max(peak,active);}assert.equal(peak,c.kind==='parallel-one'?1:2);assert.ok(existsSync(join(dir,end)));assert.equal(events().findIndex(x=>x.out===end&&x.event==='start')>events().findIndex(x=>x.out===b&&x.event==='end'),true);break;
   case 'command-failure':manifest(`build ${a}: bad\nbuild ${end}: copy ${a}\ndefault ${end}`);bad([]);assert.equal(existsSync(join(dir,end)),false);assert.equal(starts().filter(x=>x.out===end).length,0);bad([]);assert.equal(starts().filter(x=>x.out===a).length,2);break;
   case 'missing-input':manifest(`build ${a}: copy no_such_file`);bad([]);assert.equal(existsSync(join(dir,a)),false);break;
   case 'cycle':manifest(`build ${a}: copy ${b}\nbuild ${b}: copy ${a}\ndefault ${a}`);bad([]);break;
   case 'unknown-target':manifest(`value = ${text}\nbuild ${a}: literal`);bad(['unknown']);break;
   case 'dry-run':put(source,text);manifest(`build ${a}: copy ${source}`);const r=ok(['-n']);assert.ok(r.stdout.includes('worker.mjs'));assert.equal(existsSync(join(dir,a)),false);assert.equal(starts().length,0);break;

   case 'variable-suffix':manifest(`stem = ${text}
rule suffix
  command = $node worker.mjs literal $out $stem.txt
build ${a}: suffix`);ok();assert.equal(get(a),text+'.txt');break;
   case 'relative-alias':put(source,text);manifest(`build ${a}: copy ${source}
build ${end}: copy ./${a}
default ${end}`);ok();assert.equal(get(end),text);assert.deepEqual(starts().map(x=>x.out),[a,end]);break;
   case 'phony-force':manifest(`value = ${text}
build force: phony
build ${a}: literal force`);ok();ok();assert.equal(starts().length,2);assert.equal(get(a),text);break;
   case 'rootless-cycle':manifest(`build ${a}: phony ${b}
build ${b}: phony ${a}`);bad([]);break;
   case 'depfile-producer':put(source,text);put(other,'one');put(file,`node = ${JSON.stringify(process.execPath)}
rule copy
  command = $node worker.mjs copy $out $in
rule dep
  command = $node worker.mjs dep $out ${source} ${stamp}
  depfile = $out.d
build ${stamp}: copy ${other}
build ${a}: dep ${source}
default ${a}
`);ok([stamp]);ok();await wait(80);put(other,'two');ok();assert.equal(get(a),text+'|two');assert.equal(starts().filter(x=>x.out===a).length,2);break;
   case 'existing-unknown':put('not-output','exists');manifest(`value = ${text}
build ${a}: literal`);ok();bad(['not-output']);assert.equal(get(a),text);break;
   case 'phony-chain':manifest(`value = ${text}
build always: phony
build ${a}: literal always
build ${end}: copy ${a}
default ${end}`);ok();ok();assert.equal(starts().filter(x=>x.out===a).length,2);assert.equal(starts().filter(x=>x.out===end).length,2);assert.equal(get(end),text);break;
   case 'alias-change':put(source,text);manifest(`build ${a}: copy ${source}
build ${end}: copy ./${a}
default ${end}`);ok();await wait(80);put(source,text+'2');ok([`./${end}`]);assert.equal(get(end),text+'2');assert.equal(starts().length,4);break;
   case 'implicit-order-composition':put(source,text);put(other,'header');manifest(`value = gate
build ${stamp}: literal
build ${a}: copy ${source} | ${other} || ${stamp}
build ${end}: copy ${a}
default ${end}`);ok();await wait(80);put(stamp,'changedgate');ok();assert.equal(starts().length,3);await wait(80);put(other,'newheader');ok();assert.equal(starts().filter(x=>x.out===a).length,2);assert.equal(starts().filter(x=>x.out===end).length,2);assert.equal(get(end),text);break;
   case 'failure-recovery':manifest(`build ${a}: bad
build ${end}: copy ${a}
default ${end}`);bad([]);assert.equal(existsSync(join(dir,end)),false);manifest(`value = recovered
build ${a}: literal
build ${end}: copy ${a}
default ${end}`);ok();assert.equal(get(end),'recovered');const before=starts().length;ok();assert.equal(starts().length,before);break;
   case 'multi-consumer':put(file,`node = ${JSON.stringify(process.execPath)}
rule multi
  command = $node worker.mjs multi $out ${text}
rule copy
  command = $node worker.mjs copy $out $in
build ${a} ${b}: multi
build ${end}: copy ${a} ${b}
default ${end}
`);ok(['-j','2']);assert.equal(get(end),text+'|'+text);assert.equal(starts().length,2);ok();assert.equal(starts().length,2);break;
   case 'dry-target-isolation':manifest(`value = ${text}
build ${a}: literal
build ${b}: literal
build group: phony ${a}
default group`);const printed=ok(['-n',b]).stdout;assert.ok(printed.includes(b));assert.ok(!printed.includes('literal '+a));assert.equal(starts().length,0);ok([b]);assert.equal(existsSync(join(dir,a)),false);assert.equal(get(b),text);break;
   default:throw Error('Unknown registered scenario');
  }
  rows.push({id:c.id,goalId:c.goalId,entryId:c.entryId,status:'pass',detail:'Executed build graph and checked side effects'});
 }catch(e){rows.push({id:c.id,goalId:c.goalId,entryId:c.entryId,status:'fail',detail:String(e.message).slice(0,2400)});}finally{rmSync(dir,{recursive:true,force:true});}}
 }finally{rmSync(home,{recursive:true,force:true});}
 console.log(JSON.stringify(rows));
}
