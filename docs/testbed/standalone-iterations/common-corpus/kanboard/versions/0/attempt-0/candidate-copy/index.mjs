import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const args=process.argv.slice(2); const arg=(name,def)=>{const i=args.indexOf(name);return i<0?def:args[i+1]};
const port=Number(arg('--port', '8000')), dir=arg('--data','./data');
fs.mkdirSync(dir,{recursive:true}); const file=path.join(dir,'state.json');
let db; try { db=JSON.parse(fs.readFileSync(file,'utf8')); } catch { db={projects:[],columns:[],tasks:[],users:[{id:1,username:'admin',password:'admin',name:'Administrator',email:'',role:'app-admin'}],memberships:[],next:{project:1,column:1,task:1,user:2}}; }
function save(){const tmp=file+'.tmp';fs.writeFileSync(tmp,JSON.stringify(db));fs.renameSync(tmp,file)}
save(); const sessions=new Map();
const id=(x)=>Number(x); const next=(kind)=>db.next[kind]++;
const project=(p)=>db.projects.find(x=>x.id===id(p)); const column=(c)=>db.columns.find(x=>x.id===id(c)); const task=(t)=>db.tasks.find(x=>x.id===id(t));
const cols=(p)=>db.columns.filter(x=>x.project_id===id(p)).sort((a,b)=>a.position-b.position);
const ordered=(c)=>db.tasks.filter(x=>x.column_id===id(c)).sort((a,b)=>a.position-b.position||a.id-b.id);
function renumber(list){list.forEach((x,i)=>x.position=i+1)}
function access(actor,p,write=false){if(actor.app || actor.user?.role==='app-admin')return true; const m=db.memberships.find(x=>x.project_id===id(p)&&x.user_id===actor.user?.id);return !!m&&(!write||m.role!=='project-viewer')}
function requireAccess(a,p,w=false){if(!project(p)||!access(a,p,w))throw Error('Access denied')}
function admin(a){if(!a.app&&a.user?.role!=='app-admin')throw Error('Access denied')}
const methods={
 createProject(a,p){admin(a);if(!p.name)throw Error('Name required');let x={id:next('project'),name:String(p.name),description:p.description??'',is_active:1};db.projects.push(x);for(const title of ['Backlog','Ready','Work in progress','Done'])db.columns.push({id:next('column'),project_id:x.id,title,position:cols(x.id).length+1,task_limit:0,description:''});return x.id},
 getProjectById(a,p){let x=project(p.project_id);if(x)requireAccess(a,x.id);return x||null},
 getProjectByName(a,p){let x=db.projects.find(x=>x.name===p.name);if(x)requireAccess(a,x.id);return x||null},
 getAllProjects(a){return db.projects.filter(x=>access(a,x.id))},
 getColumns(a,p){requireAccess(a,p.project_id);return cols(p.project_id)},
 addColumn(a,p){requireAccess(a,p.project_id,true);let x={id:next('column'),project_id:id(p.project_id),title:p.title,position:cols(p.project_id).length+1,task_limit:id(p.task_limit||0),description:p.description??''};db.columns.push(x);return x.id},
 updateColumn(a,p){let x=column(p.column_id);if(!x)return false;requireAccess(a,x.project_id,true);x.title=p.title;x.task_limit=id(p.task_limit||0);x.description=p.description??'';return true},
 changeColumnPosition(a,p){let x=column(p.column_id);if(!x||x.project_id!==id(p.project_id))return false;requireAccess(a,x.project_id,true);let list=cols(x.project_id).filter(c=>c!==x);list.splice(Math.max(0,Math.min(list.length,id(p.position)-1)),0,x);renumber(list);return true},
 removeColumn(a,p){let x=column(p.column_id);if(!x)return false;requireAccess(a,x.project_id,true);if(ordered(x.id).length)return false;db.columns=db.columns.filter(c=>c!==x);renumber(cols(x.project_id));return true},
 createTask(a,p){requireAccess(a,p.project_id,true);let c=id(p.column_id||0)?column(p.column_id):cols(p.project_id)[0];if(!c||c.project_id!==id(p.project_id))return false;let x={id:next('task'),title:p.title,project_id:id(p.project_id),column_id:c.id,description:p.description??'',color_id:p.color_id??'',score:id(p.score||0),priority:id(p.priority||0),is_active:1,position:ordered(c.id).length+1,swimlane_id:1};db.tasks.push(x);return x.id},
 getTask(a,p){let x=task(p.task_id);if(x)requireAccess(a,x.project_id);return x||null},
 updateTask(a,p){let x=task(p.id);if(!x)return false;requireAccess(a,x.project_id,true);for(const k of ['title','description','score','priority'])if(Object.hasOwn(p,k))x[k]=p[k];return true},
 getAllTasks(a,p){requireAccess(a,p.project_id);return db.tasks.filter(x=>x.project_id===id(p.project_id)&&x.is_active===id(p.status_id??1)).sort((x,y)=>x.column_id-y.column_id||x.position-y.position)},
 removeTask(a,p){let x=task(p.task_id);if(!x)return false;requireAccess(a,x.project_id,true);db.tasks=db.tasks.filter(t=>t!==x);renumber(ordered(x.column_id));return true},
 moveTaskPosition(a,p){let x=task(p.task_id),c=column(p.column_id);if(!x||!c||x.project_id!==id(p.project_id)||c.project_id!==x.project_id)return false;requireAccess(a,x.project_id,true);let old=x.column_id;let source=ordered(old).filter(t=>t!==x);renumber(source);x.column_id=c.id;if(p.swimlane_id!==undefined)x.swimlane_id=id(p.swimlane_id);let dest=old===c.id?source:ordered(c.id).filter(t=>t!==x);dest.splice(Math.max(0,Math.min(dest.length,id(p.position)-1)),0,x);renumber(dest);return true},
 closeTask(a,p){let x=task(p.task_id);if(!x)return false;requireAccess(a,x.project_id,true);x.is_active=0;return true},
 openTask(a,p){let x=task(p.task_id);if(!x)return false;requireAccess(a,x.project_id,true);x.is_active=1;return true},
 createUser(a,p){admin(a);if(!p.username||db.users.some(x=>x.username===p.username))return false;let x={id:next('user'),username:p.username,password:p.password,name:p.name??'',email:p.email??'',role:p.role??'app-user'};db.users.push(x);return x.id},
 addProjectUser(a,p){admin(a);if(!project(p.project_id)||!db.users.some(x=>x.id===id(p.user_id)))return false;let m=db.memberships.find(x=>x.project_id===id(p.project_id)&&x.user_id===id(p.user_id));if(m)m.role=p.role??'project-member';else db.memberships.push({project_id:id(p.project_id),user_id:id(p.user_id),role:p.role??'project-member'});return true}
};
function basic(req){let h=req.headers.authorization||'';if(!h.startsWith('Basic '))return null;let [u,...rest]=Buffer.from(h.slice(6),'base64').toString().split(':');let pw=rest.join(':');if(u==='jsonrpc'&&pw==='agrestic-test-token')return {app:true};let user=db.users.find(x=>x.username===u&&x.password===pw);return user?{user}:null}
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function html(body){return `<!doctype html><html><head><meta charset="utf-8"><title>Kanboard</title></head><body>${body}</body></html>`}
function login(error=''){return html(`<h1>Sign in</h1>${error?'<p>Invalid username or password</p>':''}<form method="post" action="/"><label>Username <input name="username" autocomplete="username"></label><label>Password <input name="password" type="password" autocomplete="current-password"></label><button type="submit">Sign in</button></form>`)}
const server=http.createServer(async(req,res)=>{try{let url=new URL(req.url,'http://localhost');let chunks=[];for await(const chunk of req)chunks.push(chunk);let body=Buffer.concat(chunks).toString();if(url.pathname==='/jsonrpc.php'&&req.method==='POST'){let q;try{q=JSON.parse(body)}catch{q={}};let actor=basic(req),out={jsonrpc:'2.0',id:q.id??null};try{if(!actor)throw Error('Authentication failed');if(typeof methods[q.method]!=='function')throw Error('Method not found');out.result=methods[q.method](actor,q.params||{});save()}catch(e){out.error={code:-32000,message:e.message}}res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify(out));return}
let cookies=Object.fromEntries((req.headers.cookie||'').split(';').map(s=>s.trim().split('=')));let user=db.users.find(x=>x.id===sessions.get(cookies.session));if(req.method==='POST'){let form=new URLSearchParams(body);let u=db.users.find(x=>x.username===form.get('username')&&x.password===form.get('password'));if(u){let token=crypto.randomBytes(24).toString('hex');sessions.set(token,u.id);res.writeHead(302,{'Set-Cookie':`session=${token}; Path=/; HttpOnly; SameSite=Lax`,Location:'/'});res.end();return}res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Set-Cookie':'session=; Path=/; Max-Age=0'});res.end(login(true));return}
res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});if(!user){res.end(login());return}let pid=id(url.searchParams.get('project_id'));let pr=project(pid);if(pr&&access({user},pid)){res.end(html(`<h1>${esc(pr.name)}</h1>${cols(pid).map(c=>`<section><h2>${esc(c.title)}</h2>${ordered(c.id).filter(t=>t.is_active).map(t=>`<div>${esc(t.title)}</div>`).join('')}</section>`).join('')}`));return}res.end(html(`<h1>Projects</h1>${db.projects.filter(p=>access({user},p.id)).map(p=>`<p><a href="/?controller=BoardViewController&amp;action=show&amp;project_id=${p.id}">${esc(p.name)}</a></p>`).join('')}`))}catch{res.writeHead(500);res.end('Internal error')}});
server.listen(port,'127.0.0.1');process.on('SIGTERM',()=>{save();server.close(()=>process.exit(0))});
