import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const args=process.argv.slice(2); const arg=(name, fallback)=>{const i=args.indexOf(name); return i<0?fallback:args[i+1]};
const port=Number(arg('--port',3000)), dir=arg('--data','./data'); fs.mkdirSync(dir,{recursive:true}); const file=path.join(dir,'state.json');
let db; try { db=JSON.parse(fs.readFileSync(file,'utf8')); } catch { db={projects:[],columns:[],tasks:[],users:[{id:1,username:'admin',password:'admin',name:'Administrator',email:'',role:'app-admin'}],memberships:[],next:{project:1,column:1,task:1,user:2}}; }
const save=()=>{const temp=file+'.tmp';fs.writeFileSync(temp,JSON.stringify(db));fs.renameSync(temp,file)}; save();
const id=(kind)=>db.next[kind]++; const num=x=>Number(x); const eq=(a,b)=>num(a)===num(b); const project=x=>db.projects.find(p=>eq(p.id,x)); const column=x=>db.columns.find(c=>eq(c.id,x)); const task=x=>db.tasks.find(t=>eq(t.id,x));
const cols=p=>db.columns.filter(c=>eq(c.project_id,p)).sort((a,b)=>a.position-b.position); const tasks=c=>db.tasks.filter(t=>eq(t.column_id,c)).sort((a,b)=>a.position-b.position); const reorder=a=>a.forEach((v,i)=>v.position=i+1);
const sessions=new Map();
function allowed(user,p,write=false){if(user.app||user.role==='app-admin')return true; const m=db.memberships.find(m=>eq(m.project_id,p)&&eq(m.user_id,user.id));return !!m&&(!write||m.role!=='project-viewer')}
function requireAccess(user,p,write=false){if(!project(p)||!allowed(user,p,write))throw Error('Access denied')}
const required={createProject:['name'],getProjectById:['project_id'],getProjectByName:['name'],getColumns:['project_id'],addColumn:['project_id','title'],updateColumn:['column_id','title'],changeColumnPosition:['project_id','column_id','position'],removeColumn:['column_id'],createTask:['title','project_id'],getTask:['task_id'],updateTask:['id'],getAllTasks:['project_id'],removeTask:['task_id'],closeTask:['task_id'],openTask:['task_id'],moveTaskPosition:['project_id','task_id','column_id','position','swimlane_id'],createUser:['username','password'],addProjectUser:['project_id','user_id']};
function rpc(method,p,u){let v,c,t,a;
 for(const key of required[method]??[]) if(!Object.hasOwn(p,key)||p[key]===null) throw Error('Invalid params');
 switch(method){
 case 'createProject': if(!u.app&&u.role!=='app-admin')throw Error('Access denied'); v={id:id('project'),name:p.name,description:p.description??'',is_active:1};db.projects.push(v); ['Backlog','Ready','Work in progress','Done'].forEach((title,i)=>db.columns.push({id:id('column'),project_id:v.id,title,position:i+1,task_limit:0,description:''}));return v.id;
 case 'getProjectById': v=project(p.project_id); if(v)requireAccess(u,v.id); return v??null;
 case 'getProjectByName': v=db.projects.find(x=>x.name===p.name);if(v)requireAccess(u,v.id);return v??null;
 case 'getAllProjects': return db.projects.filter(x=>allowed(u,x.id));
 case 'getColumns': requireAccess(u,p.project_id);return cols(p.project_id);
 case 'addColumn': requireAccess(u,p.project_id,true);v={id:id('column'),project_id:num(p.project_id),title:p.title,task_limit:num(p.task_limit??0),description:p.description??'',position:cols(p.project_id).length+1};db.columns.push(v);return v.id;
 case 'updateColumn': c=column(p.column_id);if(!c)return false;requireAccess(u,c.project_id,true);c.title=p.title;c.task_limit=num(p.task_limit??0);c.description=p.description??'';return true;
 case 'changeColumnPosition': c=column(p.column_id);if(!c||!eq(c.project_id,p.project_id))return false;requireAccess(u,p.project_id,true);a=cols(p.project_id).filter(x=>x!==c);a.splice(Math.max(0,Math.min(a.length,num(p.position)-1)),0,c);reorder(a);return true;
 case 'removeColumn': c=column(p.column_id);if(!c)return false;requireAccess(u,c.project_id,true);if(tasks(c.id).length)return false;db.columns=db.columns.filter(x=>x!==c);reorder(cols(c.project_id));return true;
 case 'createTask': requireAccess(u,p.project_id,true);c=p.column_id?column(p.column_id):cols(p.project_id)[0];if(!c||!eq(c.project_id,p.project_id))return false;v={id:id('task'),title:p.title,project_id:num(p.project_id),column_id:c.id,description:p.description??'',color_id:p.color_id??'',score:num(p.score??0),priority:num(p.priority??0),is_active:1,position:tasks(c.id).length+1,swimlane_id:1};db.tasks.push(v);return v.id;
 case 'getTask': t=task(p.task_id);if(t)requireAccess(u,t.project_id);return t??null;
 case 'updateTask': t=task(p.id);if(!t)return false;requireAccess(u,t.project_id,true);for(const k of ['title','description','score','priority'])if(p[k]!==undefined)t[k]=p[k];return true;
 case 'getAllTasks': requireAccess(u,p.project_id);return db.tasks.filter(x=>eq(x.project_id,p.project_id)&&eq(x.is_active,p.status_id??1)).sort((x,y)=>x.column_id-y.column_id||x.position-y.position);
 case 'removeTask': t=task(p.task_id);if(!t)return false;requireAccess(u,t.project_id,true);db.tasks=db.tasks.filter(x=>x!==t);reorder(tasks(t.column_id));return true;
 case 'closeTask': case 'openTask': t=task(p.task_id);if(!t)return false;requireAccess(u,t.project_id,true);t.is_active=method==='openTask'?1:0;return true;
 case 'moveTaskPosition': t=task(p.task_id);c=column(p.column_id);if(!t||!c||!eq(t.project_id,p.project_id)||!eq(c.project_id,p.project_id))return false;requireAccess(u,p.project_id,true);a=tasks(t.column_id).filter(x=>x!==t);reorder(a);let dest=eq(t.column_id,c.id)?a:tasks(c.id);t.column_id=c.id;if(p.swimlane_id!==undefined)t.swimlane_id=num(p.swimlane_id);dest.splice(Math.max(0,Math.min(dest.length,num(p.position)-1)),0,t);reorder(dest);return true;
 case 'createUser': if(!u.app&&u.role!=='app-admin')throw Error('Access denied');if(db.users.some(x=>x.username===p.username))return false;v={id:id('user'),username:p.username,password:p.password,name:p.name??'',email:p.email??'',role:p.role??'app-user'};db.users.push(v);return v.id;
 case 'addProjectUser': requireAccess(u,p.project_id,true);if(!db.users.some(x=>eq(x.id,p.user_id)))return false;v=db.memberships.find(x=>eq(x.project_id,p.project_id)&&eq(x.user_id,p.user_id));if(v)v.role=p.role??'project-member';else db.memberships.push({project_id:num(p.project_id),user_id:num(p.user_id),role:p.role??'project-member'});return true;
 default: throw Error('Method not found');
 }}
const escape=s=>String(s??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const login=`<!doctype html><html><head><title>Sign in</title></head><body><main><h1>Sign in</h1><form method="post" action="/"><label>Username <input name="username" autocomplete="username" required></label><label>Password <input name="password" type="password" autocomplete="current-password" required></label><button type="submit">Sign in</button></form></main></body></html>`;
function auth(req){const h=req.headers.authorization||'';const match=/^Basic\s+(.+)$/i.exec(h);if(!match)return null;let s;try{s=Buffer.from(match[1],'base64').toString()}catch{return null}const i=s.indexOf(':');const name=s.slice(0,i),pass=s.slice(i+1);if(i<0)return null;if(name==='jsonrpc'&&pass==='agrestic-test-token')return {app:true};return db.users.find(x=>x.username===name&&x.password===pass)||null}
function body(req){return new Promise((resolve,reject)=>{let chunks=[],size=0;req.on('data',x=>{chunks.push(x);size+=x.length;if(size>1e6)req.destroy()});req.on('end',()=>resolve(Buffer.concat(chunks).toString('utf8')));req.on('error',reject)})}
const server=http.createServer(async(req,res)=>{try{const url=new URL(req.url,'http://localhost');if(url.pathname==='/jsonrpc.php'&&req.method==='POST'){let q;const rawIds=new WeakMap();
 try{q=JSON.parse(await body(req),function(key,value,context){if(key==='id' && typeof value==='number' && context?.source) rawIds.set(this,context.source);return value})}catch{res.writeHead(200,{'Content-Type':'application/json'});return res.end(JSON.stringify({jsonrpc:'2.0',id:null,error:{code:-32700,message:'Parse error'}}))}
 const user=auth(req);
 const error=(id,code,message)=>({jsonrpc:'2.0',id,error:{code,message}});
 function handle(q){
  if(!q || typeof q!=='object' || Array.isArray(q))return error(null,-32600,'Invalid request');
  const hasId=Object.hasOwn(q,'id');
  const responseId=rawIds.has(q)&&typeof JSON.rawJSON==='function'?JSON.rawJSON(rawIds.get(q)):(q.id??null);
  if(q.jsonrpc!=='2.0'||typeof q.method!=='string'||(q.params!==undefined&&(!q.params||typeof q.params!=='object'||Array.isArray(q.params))))return error(responseId,-32600,'Invalid request');
  let out;try{if(!user)throw Error('Authentication failed');const result=rpc(q.method,q.params??{},user);save();out={jsonrpc:'2.0',id:responseId,result}}catch(e){out=error(responseId,e.message==='Method not found'?-32601:e.message==='Invalid params'?-32602:-32603,e.message)}
  return hasId?out:null;
 }
 let out;if(Array.isArray(q)){out=q.length?q.map(handle).filter(x=>x!==null):error(null,-32600,'Invalid request');if(Array.isArray(out)&&!out.length)out=null}else out=handle(q);
 res.writeHead(200,{'Content-Type':'application/json'});return res.end(out===null?'':JSON.stringify(out))}
 if(url.pathname==='/'){let token=(req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith('session='))?.slice(8);let user=db.users.find(x=>eq(x.id,sessions.get(token)));if(req.method==='POST'){const form=new URLSearchParams(await body(req));user=db.users.find(x=>x.username===form.get('username')&&x.password===form.get('password'));if(user){token=crypto.randomBytes(24).toString('hex');sessions.set(token,user.id);res.writeHead(302,{'Set-Cookie':`session=${token}; HttpOnly; SameSite=Lax; Path=/`,'Location':'/'});return res.end()}if(token)sessions.delete(token);res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Set-Cookie':'session=; Max-Age=0; Path=/'});return res.end(login)}if(!user){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});return res.end(login)}let html;if(url.searchParams.get('controller')==='BoardViewController'){const p=project(url.searchParams.get('project_id'));if(!p||!allowed(user,p.id)){res.writeHead(403,{'Content-Type':'text/html'});return res.end('Access denied')}html=`<h1>${escape(p.name)}</h1>`+cols(p.id).map(c=>`<section><h2>${escape(c.title)}</h2>${tasks(c.id).filter(t=>t.is_active).map(t=>`<article>${escape(t.title)}</article>`).join('')}</section>`).join('')}else html='<h1>Projects</h1>'+db.projects.filter(p=>allowed(user,p.id)).map(p=>`<p><a href="/?controller=BoardViewController&amp;action=show&amp;project_id=${p.id}">${escape(p.name)}</a></p>`).join('');res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});return res.end(`<!doctype html><html><body><main>${html}</main></body></html>`)}res.writeHead(404);res.end('Not found')}catch{res.writeHead(500);res.end('Internal error')}});
server.listen(port,'127.0.0.1');process.on('SIGTERM',()=>{save();server.close(()=>process.exit(0))});
