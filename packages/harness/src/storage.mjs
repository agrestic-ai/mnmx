import {createHash,randomUUID} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {constants,cpSync,readFileSync,writeFileSync,readdirSync,mkdirSync,existsSync,renameSync,rmSync,lstatSync,linkSync,unlinkSync,chmodSync} from 'node:fs';
import {join,relative,dirname,basename} from 'node:path';
import {hostname} from 'node:os';
export const hash=x=>createHash('sha256').update(x).digest('hex');
// On macOS some Node versions apply the umask to copied files. The retained
// digest covers each file's permission bits. Keep scratch directories private.
function restoreFileModes(from, to) {
  for (const entry of readdirSync(from, {withFileTypes:true})) {
    const source = join(from, entry.name), target = join(to, entry.name);
    const copy = lstatSync(target);
    if (entry.isDirectory() && copy.isDirectory()) {
      restoreFileModes(source, target);
    } else if (entry.isFile() && copy.isFile()) {
      const mode = lstatSync(source).mode & 0o777;
      if ((copy.mode & 0o777) !== mode) chmodSync(target, mode);
    } else {
      throw Error('Expected a materialized copy: ' + target);
    }
  }
}

export function cloneTree(from, to) {
  cpSync(from, to, {recursive:true, mode:constants.COPYFILE_FICLONE});
  restoreFileModes(from, to);
}
export const read=p=>JSON.parse(readFileSync(p,'utf8'));
export function save(p,v,tempDirectory=dirname(p)){const tmp=join(tempDirectory,basename(p)+'.tmp-'+randomUUID());writeFileSync(tmp,JSON.stringify(v,null,2)+'\n',{flag:'wx'});try{linkSync(tmp,p);}finally{unlinkSync(tmp);}}
export function manifest(root){
 const files=[];
 function walk(dir){for(const e of readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:0)){
  const p=join(dir,e.name);if(e.isSymbolicLink())throw Error('Symlink forbidden: '+p);
  if(e.isDirectory())walk(p);else if(e.isFile())files.push([relative(root,p),hash(readFileSync(p))]);else throw Error('Unsupported file: '+p);
 }}walk(root);return Object.fromEntries(files);
}
export function verify(root,expected){if(JSON.stringify(manifest(root))!==JSON.stringify(expected))throw Error('Frozen files changed: '+root);}
export function seal(dir){const files=manifest(dir);save(join(dir,'seal.json'),files,dirname(dir));return files;}
export function verifySeal(dir){const expected=read(join(dir,'seal.json'));const actual=manifest(dir);delete actual['seal.json'];if(JSON.stringify(actual)!==JSON.stringify(expected))throw Error('Sealed stage changed: '+dir);}
// Keep a generated folder out of Git status. A project that already tracks files in it keeps its own rules.
export function ignoreFolder(dir){
 const file=join(dir,'.gitignore');
 if(existsSync(file)||spawnSync('git',['-C',dir,'ls-files','--cached','-z','--','.'],{maxBuffer:1<<30}).stdout?.length)return;
 try{writeFileSync(file,'*\n',{flag:'wx'});}catch(error){if(error.code!=='EEXIST')throw error;}
}
export function alive(pid){try{process.kill(pid,0);return true;}catch(e){return e.code==='EPERM';}}
export function lock(root){
 const dir=join(root,'.lock');
 try{mkdirSync(dir);}catch(e){
  if(e.code!=='EEXIST')throw e;
  const ownerPath=join(dir,'owner.json');
  if(!existsSync(ownerPath))throw Error('Lock has no owner; inspect and remove .lock only after confirming no live runner');
  const owner=read(ownerPath);
  if(owner.host!==hostname()||alive(owner.pid))throw Error('Run already locked by '+owner.host+':'+owner.pid);
  // Only one contender can reclaim this specific stale lock directory.
  const reclaim=join(dir,'reclaim');try{mkdirSync(reclaim);}catch{throw Error('Another process is reclaiming the stale lock; retry resume');}
  const now=read(ownerPath);if(now.token!==owner.token||alive(now.pid))throw Error('Lock ownership changed; retry resume');
  renameSync(dir,join(root,`.stale-lock-${randomUUID()}`));mkdirSync(dir);
 }
 const identity={pid:process.pid,host:hostname(),token:randomUUID()};save(join(dir,'owner.json'),identity);
 return ()=>{if(existsSync(join(dir,'owner.json'))&&read(join(dir,'owner.json')).token===identity.token)rmSync(dir,{recursive:true});};
}
export function nextExecution(stage){
 mkdirSync(stage,{recursive:true});
 const runs=readdirSync(stage).filter(x=>/^execution-\d+$/.test(x)).sort();
 for(const name of runs){const dir=join(stage,name);function checkProcesses(p){if(existsSync(join(p,'process.json'))&&existsSync(join(p,'invocation.json'))){const r=read(join(p,'process.json'));if(r.host!==hostname())throw Error('Cannot establish prior process liveness on '+r.host);if(!existsSync(join(p,'exit.json'))&&alive(r.pid))throw Error('Prior stage process is still running: '+r.pid);}for(const e of readdirSync(p,{withFileTypes:true}))if(e.isDirectory()&&!['workspace','candidate'].includes(e.name))checkProcesses(join(p,e.name));}checkProcesses(dir);if(!existsSync(join(dir,'seal.json')))seal(dir);}
 const dir=join(stage,`execution-${String(runs.length).padStart(4,'0')}`);mkdirSync(dir);return dir;
}
export function completed(stage){const p=join(stage,'complete.json');if(!existsSync(p))return null;const c=read(p);if(typeof c.execution!=='string'||!/^execution-\d+$/.test(c.execution))throw Error('Invalid execution pointer');const dir=join(stage,c.execution);verifySeal(dir);if(hash(readFileSync(join(dir,'seal.json')))!==c.sealHash)throw Error('Stage seal changed: '+stage);const result=read(join(dir,'result.json'));if(JSON.stringify(result)!==JSON.stringify(c.result))throw Error('Stage result pointer changed: '+stage);return {dir,result};}
export function complete(stage,dir,result){seal(dir);save(join(stage,'complete.json'),{execution:relative(stage,dir),sealHash:hash(readFileSync(join(dir,'seal.json'))),result});return {dir,result};}
export function assertPlainDirectory(path){if(!lstatSync(path).isDirectory()||lstatSync(path).isSymbolicLink())throw Error('Expected materialized directory: '+path);manifest(path);}
