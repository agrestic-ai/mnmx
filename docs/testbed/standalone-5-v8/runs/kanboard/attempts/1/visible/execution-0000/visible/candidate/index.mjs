import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const args = process.argv.slice(2);
const option = (name, fallback) => { const i = args.indexOf(name); return i < 0 ? fallback : args[i + 1]; };
const port = Number(option('--port', '8000'));
const dir = option('--data', './data');
fs.mkdirSync(dir, {recursive:true});
const file = path.join(dir, 'state.json');
let db;
try { db = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { if (e.code !== 'ENOENT') throw e; db = {projects:[], columns:[], tasks:[], users:[{id:1,username:'admin',password:'admin',name:'Administrator',email:'',role:'app-admin'}], memberships:[], next:{project:1,column:1,task:1,user:2}}; }
function save() { const tmp = file + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(db)); fs.renameSync(tmp,file); }
save();
const num = x => Number(x);
const same = (a,b) => num(a) === num(b);
const find = (list,id) => list.find(x => same(x.id,id));
const columns = id => db.columns.filter(c => same(c.project_id,id)).sort((a,b)=>a.position-b.position);
const tasks = id => db.tasks.filter(t => same(t.column_id,id)).sort((a,b)=>a.position-b.position || a.id-b.id);
function normalize(list) { list.forEach((x,i)=>x.position=i+1); }
function permission(user, project, write=false) { if (user.app || user.role === 'app-admin') return true; const m = db.memberships.find(m=>same(m.project_id,project)&&same(m.user_id,user.id)); return !!m && (!write || m.role !== 'project-viewer'); }
function requireProject(user,id,write=false) { if (!find(db.projects,id) || !permission(user,id,write)) throw Error('Access denied'); }
function taskFor(user,id,write=false) { const t=find(db.tasks,id); if(t) requireProject(user,t.project_id,write); return t; }
function admin(user) { if (!user.app && user.role !== 'app-admin') throw Error('Access denied'); }
const methods = {
 createProject(p,u) { admin(u); if (!p.name) return false; const x={id:db.next.project++,name:p.name,description:p.description??'',is_active:1}; db.projects.push(x); for(const title of ['Backlog','Ready','Work in progress','Done']) db.columns.push({id:db.next.column++,project_id:x.id,title,position:columns(x.id).length+1,task_limit:0,description:''}); return x.id; },
 getProjectById(p,u) { const x=find(db.projects,p.project_id); if(x) requireProject(u,x.id); return x??null; },
 getProjectByName(p,u) { const x=db.projects.find(x=>x.name===p.name); if(x) requireProject(u,x.id); return x??null; },
 getAllProjects(p,u) { return db.projects.filter(x=>permission(u,x.id)); },
 getColumns(p,u) { requireProject(u,p.project_id); return columns(p.project_id); },
 addColumn(p,u) { requireProject(u,p.project_id,true); if(!p.title) return false; const x={id:db.next.column++,project_id:num(p.project_id),title:p.title,task_limit:num(p.task_limit??0),description:p.description??'',position:columns(p.project_id).length+1}; db.columns.push(x); return x.id; },
 updateColumn(p,u) { const c=find(db.columns,p.column_id); if(!c)return false; requireProject(u,c.project_id,true); c.title=p.title; c.task_limit=num(p.task_limit??0); c.description=p.description??''; return true; },
 changeColumnPosition(p,u) { requireProject(u,p.project_id,true); const c=find(db.columns,p.column_id); if(!c || !same(c.project_id,p.project_id)) return false; const list=columns(p.project_id).filter(x=>x!==c); list.splice(Math.max(0,Math.min(list.length,num(p.position)-1)),0,c); normalize(list); return true; },
 removeColumn(p,u) { const c=find(db.columns,p.column_id); if(!c)return false; requireProject(u,c.project_id,true); if(tasks(c.id).length)return false; db.columns=db.columns.filter(x=>x!==c); normalize(columns(c.project_id)); return true; },
 createTask(p,u) { requireProject(u,p.project_id,true); const c=p.column_id && num(p.column_id)!==0 ? find(db.columns,p.column_id) : columns(p.project_id)[0]; if(!c || !same(c.project_id,p.project_id) || !p.title)return false; const t={id:db.next.task++,title:p.title,project_id:num(p.project_id),column_id:c.id,description:p.description??'',color_id:p.color_id??'',score:num(p.score??0),priority:num(p.priority??0),is_active:1,position:tasks(c.id).length+1,swimlane_id:1}; db.tasks.push(t); return t.id; },
 getTask(p,u) { return taskFor(u,p.task_id)??null; },
 updateTask(p,u) { const t=taskFor(u,p.id,true); if(!t)return false; for(const k of ['title','description','score','priority']) if(p[k]!==undefined) t[k]=['score','priority'].includes(k)?num(p[k]):p[k]; return true; },
 getAllTasks(p,u) { requireProject(u,p.project_id); return db.tasks.filter(t=>same(t.project_id,p.project_id)&&same(t.is_active,p.status_id??1)).sort((a,b)=>a.column_id-b.column_id||a.position-b.position); },
 removeTask(p,u) { const t=taskFor(u,p.task_id,true); if(!t)return false; db.tasks=db.tasks.filter(x=>x!==t); normalize(tasks(t.column_id)); return true; },
 moveTaskPosition(p,u) { requireProject(u,p.project_id,true); const t=taskFor(u,p.task_id,true), c=find(db.columns,p.column_id); if(!t||!c||!same(t.project_id,p.project_id)||!same(c.project_id,p.project_id))return false; const old=t.column_id; const source=tasks(old).filter(x=>x!==t); normalize(source); t.column_id=c.id; if(p.swimlane_id!==undefined)t.swimlane_id=num(p.swimlane_id); const dest=same(old,c.id)?source:tasks(c.id).filter(x=>x!==t); dest.splice(Math.max(0,Math.min(dest.length,num(p.position)-1)),0,t); normalize(dest); return true; },
 closeTask(p,u) { const t=taskFor(u,p.task_id,true); if(!t)return false; t.is_active=0; return true; },
 openTask(p,u) { const t=taskFor(u,p.task_id,true); if(!t)return false; t.is_active=1; return true; },
 createUser(p,u) { admin(u); if(!p.username || db.users.some(x=>x.username===p.username))return false; const x={id:db.next.user++,username:p.username,password:p.password??'',name:p.name??'',email:p.email??'',role:p.role??'app-user'}; db.users.push(x); return x.id; },
 addProjectUser(p,u) { admin(u); if(!find(db.projects,p.project_id)||!find(db.users,p.user_id))return false; let m=db.memberships.find(x=>same(x.project_id,p.project_id)&&same(x.user_id,p.user_id)); if(!m) db.memberships.push(m={project_id:num(p.project_id),user_id:num(p.user_id)}); m.role=p.role??'project-member'; return true; }
};
const sessions=new Map();
function auth(req) { const h=req.headers.authorization||''; const match=/^Basic\s+(.+)$/i.exec(h); if(!match)return null; let raw; try { raw=Buffer.from(match[1],'base64').toString(); } catch {return null;} const i=raw.indexOf(':'); if(i<0)return null; const name=raw.slice(0,i),pass=raw.slice(i+1); if(name==='jsonrpc'&&pass==='agrestic-test-token')return {app:true}; return db.users.find(u=>u.username===name&&u.password===pass)??null; }
const esc = s => String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const login = message => `<!doctype html><html><head><title>Sign in</title></head><body><main><h1>Sign in</h1>${message?'<p>Invalid username or password</p>':''}<form method="post" action="/login"><label for="username">Username</label><input id="username" name="username" autocomplete="username"><label for="password">Password</label><input id="password" name="password" type="password" autocomplete="current-password"><button type="submit">Sign in</button></form></main></body></html>`;
function body(req) { return new Promise((resolve,reject)=>{let s='';req.setEncoding('utf8');req.on('data',c=>{s+=c;if(s.length>1e6)req.destroy();});req.on('end',()=>resolve(s));req.on('error',reject);}); }
const required = {createProject:['name'],getProjectById:['project_id'],getProjectByName:['name'],getColumns:['project_id'],addColumn:['project_id','title'],updateColumn:['column_id','title'],changeColumnPosition:['project_id','column_id','position'],removeColumn:['column_id'],createTask:['title','project_id'],getTask:['task_id'],updateTask:['id'],getAllTasks:['project_id'],removeTask:['task_id'],moveTaskPosition:['project_id','task_id','column_id','position','swimlane_id'],closeTask:['task_id'],openTask:['task_id'],createUser:['username','password'],addProjectUser:['project_id','user_id']};
const server=http.createServer(async(req,res)=>{ try {
 const url=new URL(req.url,'http://localhost');
 if(url.pathname==='/jsonrpc.php' && req.method==='POST') { let q; try { q=JSON.parse(await body(req)); } catch { res.writeHead(200,{'Content-Type':'application/json'}); return res.end(JSON.stringify({jsonrpc:'2.0',id:null,error:{code:-32700,message:'Parse error'}})); } const user=auth(req); let result; try { if(!user)throw Error('Authentication failed'); if(!q || typeof q!=='object' || Array.isArray(q) || q.jsonrpc!=='2.0'||typeof q.method!=='string')throw Error('Invalid request'); if(!Object.hasOwn(methods,q.method))throw Error('Method not found'); const params=q.params??{}; if(typeof params!=='object'||Array.isArray(params)|| (required[q.method]||[]).some(k=>!Object.hasOwn(params,k)))throw Error('Invalid params'); result=methods[q.method](params,user); save(); res.writeHead(200,{'Content-Type':'application/json'}); res.end(JSON.stringify({jsonrpc:'2.0',id:q.id??null,result})); } catch(e) { res.writeHead(200,{'Content-Type':'application/json'}); res.end(JSON.stringify({jsonrpc:'2.0',id:q?.id??null,error:{code:e.message==='Method not found'?-32601:-32600,message:e.message}})); } return; }
 if(req.method==='POST' && (url.pathname==='/login'||url.pathname==='/')) { const form=new URLSearchParams(await body(req)); const user=db.users.find(u=>u.username===form.get('username')&&u.password===form.get('password')); if(user) { const token=crypto.randomBytes(24).toString('hex'); sessions.set(token,user.id); res.writeHead(302,{'Set-Cookie':`session=${token}; HttpOnly; SameSite=Lax; Path=/`,'Location':'/'}); return res.end(); } res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Set-Cookie':'session=; Max-Age=0; Path=/'}); return res.end(login(true)); }
 if(req.method==='GET' && url.pathname==='/') { const token=(req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith('session='))?.slice(8); const user=find(db.users,sessions.get(token)); res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'}); if(!user)return res.end(login(false)); const id=url.searchParams.get('project_id'); const project=find(db.projects,id); if(id && project && permission(user,id)) { const cols=columns(id).map(c=>`<section><h2>${esc(c.title)}</h2>${tasks(c.id).filter(t=>t.is_active===1).map(t=>`<article>${esc(t.title)}</article>`).join('')}</section>`).join(''); return res.end(`<!doctype html><html><head><title>${esc(project.name)}</title></head><body><main><h1>${esc(project.name)}</h1>${cols}</main></body></html>`); } const links=db.projects.filter(p=>permission(user,p.id)).map(p=>`<li><a href="/?controller=BoardViewController&amp;action=show&amp;project_id=${p.id}">${esc(p.name)}</a></li>`).join(''); return res.end(`<!doctype html><html><body><main><h1>Projects</h1><ul>${links}</ul></main></body></html>`); }
 res.writeHead(404);res.end('Not found');
 } catch { if(!res.headersSent)res.writeHead(500);res.end('Internal error'); } });
server.listen(port,'127.0.0.1');
process.on('SIGTERM',()=>{save();server.close(()=>process.exit(0));});
