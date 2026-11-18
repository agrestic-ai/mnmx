import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const args=process.argv.slice(2); const option=(key, fallback)=>{const i=args.indexOf(key); return i<0?fallback:args[i+1]};
const port=Number(option('--port','8000')), dir=option('--data','./data');
fs.mkdirSync(dir,{recursive:true}); const file=path.join(dir,'state.json');
let db; try { db=JSON.parse(fs.readFileSync(file,'utf8')); } catch { db={projects:[],columns:[],tasks:[],users:[{id:1,username:'admin',password:'admin',name:'Administrator',email:'',role:'app-admin'}],memberships:[],next:{project:1,column:1,task:1,user:2}}; }
function save(){fs.writeFileSync(file+'.tmp',JSON.stringify(db));fs.renameSync(file+'.tmp',file)}
const sessions=new Map();
const n=x=>Number(x); const same=(a,b)=>n(a)===n(b); const by=(xs,id)=>xs.find(x=>same(x.id,id));
const cols=pid=>db.columns.filter(c=>same(c.project_id,pid)).sort((a,b)=>a.position-b.position);
const tasks=cid=>db.tasks.filter(t=>same(t.column_id,cid)).sort((a,b)=>a.position-b.position);
function order(xs){xs.forEach((x,i)=>x.position=i+1)}
function access(user,pid,write=false){if(user.app||user.role==='app-admin')return; const m=db.memberships.find(x=>same(x.project_id,pid)&&same(x.user_id,user.id));if(!m||write&&m.role==='project-viewer')throw Error('Access denied');}
function admin(user){if(!user.app&&user.role!=='app-admin')throw Error('Access denied')}
function required(v){if(!v)throw Error('Invalid parameters');return v}
function rpc(method,p,u){let x,c,a; switch(method){
case 'createProject': admin(u); x={id:db.next.project++,name:p.name,description:p.description??''}; db.projects.push(x); for(const title of ['Backlog','Ready','Work in progress','Done'])db.columns.push({id:db.next.column++,project_id:x.id,title,position:cols(x.id).length+1,task_limit:0,description:''}); return x.id;
case 'getProjectById': x=by(db.projects,p.project_id); if(x)access(u,x.id);return x??null;
case 'getProjectByName': x=db.projects.find(v=>v.name===p.name);if(x)access(u,x.id);return x??null;
case 'getAllProjects': return db.projects.filter(v=>{try{access(u,v.id);return true}catch{return false}});
case 'getColumns': access(u,p.project_id);return cols(p.project_id);
case 'addColumn': admin(u);required(by(db.projects,p.project_id));x={id:db.next.column++,project_id:n(p.project_id),title:p.title,task_limit:n(p.task_limit??0),description:p.description??'',position:cols(p.project_id).length+1};db.columns.push(x);return x.id;
case 'updateColumn': admin(u);x=required(by(db.columns,p.column_id));Object.assign(x,{title:p.title,task_limit:n(p.task_limit??0),description:p.description??''});return true;
case 'changeColumnPosition': admin(u);x=required(by(db.columns,p.column_id));if(!same(x.project_id,p.project_id))throw Error('Invalid project');a=cols(p.project_id).filter(v=>v!==x);a.splice(Math.max(0,Math.min(a.length,n(p.position)-1)),0,x);order(a);return true;
case 'removeColumn': admin(u);x=required(by(db.columns,p.column_id));if(tasks(x.id).length)return false;db.columns=db.columns.filter(v=>v!==x);order(cols(x.project_id));return true;
case 'createTask': access(u,p.project_id,true);required(by(db.projects,p.project_id));c=p.column_id?by(db.columns,p.column_id):cols(p.project_id)[0];if(!c||!same(c.project_id,p.project_id))throw Error('Invalid column');x={id:db.next.task++,title:p.title,project_id:n(p.project_id),column_id:c.id,description:p.description??'',color_id:p.color_id??'',score:n(p.score??0),priority:n(p.priority??0),is_active:1,position:tasks(c.id).length+1,swimlane_id:1};db.tasks.push(x);return x.id;
case 'getTask': x=by(db.tasks,p.task_id);if(x)access(u,x.project_id);return x??null;
case 'updateTask': x=required(by(db.tasks,p.id));access(u,x.project_id,true);for(const k of ['title','description','score','priority'])if(p[k]!==undefined)x[k]=p[k];return true;
case 'getAllTasks': access(u,p.project_id);return db.tasks.filter(t=>same(t.project_id,p.project_id)&&same(t.is_active,p.status_id??1)).sort((a,b)=>a.column_id-b.column_id||a.position-b.position);
case 'removeTask': x=required(by(db.tasks,p.task_id));access(u,x.project_id,true);db.tasks=db.tasks.filter(v=>v!==x);order(tasks(x.column_id));return true;
case 'closeTask': case 'openTask': x=required(by(db.tasks,p.task_id));access(u,x.project_id,true);x.is_active=method==='openTask'?1:0;return true;
case 'moveTaskPosition': x=required(by(db.tasks,p.task_id));access(u,p.project_id,true);c=required(by(db.columns,p.column_id));if(!same(x.project_id,p.project_id)||!same(c.project_id,p.project_id))throw Error('Invalid project');let old=x.column_id; a=tasks(c.id).filter(v=>v!==x); x.column_id=c.id;x.swimlane_id=n(p.swimlane_id??1);a.splice(Math.max(0,Math.min(a.length,n(p.position)-1)),0,x);if(!same(old,c.id))order(tasks(old));order(a);return true;
case 'createUser': admin(u);if(db.users.some(v=>v.username===p.username))return false;x={id:db.next.user++,username:p.username,password:p.password,name:p.name??'',email:p.email??'',role:p.role??'app-user'};db.users.push(x);return x.id;
case 'addProjectUser': admin(u);required(by(db.projects,p.project_id));required(by(db.users,p.user_id));x=db.memberships.find(v=>same(v.project_id,p.project_id)&&same(v.user_id,p.user_id));if(x)x.role=p.role??'project-member';else db.memberships.push({project_id:n(p.project_id),user_id:n(p.user_id),role:p.role??'project-member'});return true;
default: throw Error('Method not found');}}
function auth(req){let h=req.headers.authorization??'';if(!h.startsWith('Basic '))return null;let [name,...rest]=Buffer.from(h.slice(6),'base64').toString().split(':');let password=rest.join(':');if(name==='jsonrpc'&&password==='agrestic-test-token')return {app:true};return db.users.find(u=>u.username===name&&u.password===password)}
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const login=(error='')=>`<!doctype html><html><body><h1>Sign in</h1>${error?'<p>Invalid username or password</p>':''}<form method="post" action="/"><label>Username <input name="username" autocomplete="username"></label><label>Password <input name="password" type="password" autocomplete="current-password"></label><button type="submit">Sign in</button></form></body></html>`;
const server=http.createServer(async(req,res)=>{let body='';for await(const chunk of req)body+=chunk;let url=new URL(req.url,'http://localhost');if(url.pathname==='/jsonrpc.php'&&req.method==='POST'){res.setHeader('Content-Type','application/json');let q;try{q=JSON.parse(body);let u=auth(req);if(!u)throw Error('Authentication failed');let result=rpc(q.method,q.params??{},u);save();res.end(JSON.stringify({jsonrpc:'2.0',id:q.id??null,result}));}catch(e){res.end(JSON.stringify({jsonrpc:'2.0',id:q?.id??null,error:{code:e.message==='Method not found'?-32601:-32000,message:e.message}}));}return;}
if(url.pathname!=='/'){res.writeHead(404);res.end('Not found');return}res.setHeader('Content-Type','text/html; charset=utf-8');let sid=(req.headers.cookie??'').split(';').map(s=>s.trim()).find(s=>s.startsWith('session='))?.slice(8);let user=by(db.users,sessions.get(sid));if(req.method==='POST'){let f=new URLSearchParams(body);user=db.users.find(u=>u.username===f.get('username')&&u.password===f.get('password'));if(user){sid=crypto.randomBytes(24).toString('hex');sessions.set(sid,user.id);res.setHeader('Set-Cookie',`session=${sid}; HttpOnly; SameSite=Lax; Path=/`);res.writeHead(302,{Location:'/'});res.end();}else{if(sid)sessions.delete(sid);res.end(login(true));}return}if(!user){res.end(login());return}let pid=url.searchParams.get('project_id');if(pid){let project=by(db.projects,pid);try{required(project);access(user,pid);res.end(`<!doctype html><html><body><h1>${esc(project.name)}</h1><main>${cols(pid).map(c=>`<section><h2>${esc(c.title)}</h2>${tasks(c.id).filter(t=>t.is_active).map(t=>`<article>${esc(t.title)}</article>`).join('')}</section>`).join('')}</main></body></html>`)}catch{res.writeHead(403);res.end('Access denied')}return}res.end(`<!doctype html><html><body><h1>Projects</h1>${db.projects.filter(p=>{try{access(user,p.id);return true}catch{return false}}).map(p=>`<p><a href="/?controller=BoardViewController&amp;action=show&amp;project_id=${p.id}">${esc(p.name)}</a></p>`).join('')}</body></html>`);
});server.listen(port,'127.0.0.1');process.on('SIGTERM',()=>{save();server.close(()=>process.exit(0))});
