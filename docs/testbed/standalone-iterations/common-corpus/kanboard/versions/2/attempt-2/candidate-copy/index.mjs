import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const args = process.argv.slice(2);
const option = (name, fallback) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : fallback; };
const port = Number(option('--port', '8000'));
const dir = option('--data', './data');
fs.mkdirSync(dir, {recursive:true});
const file = path.join(dir, 'state.json');
let state;
try { state = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { if (e.code !== 'ENOENT') throw e; state = {projects:[], columns:[], tasks:[], users:[{id:1, username:'admin', password:'admin', name:'Administrator', email:'', role:'app-admin'}], memberships:[], next:{project:1,column:1,task:1,user:2}}; }
const save = () => { const tmp = file + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(state)); fs.renameSync(tmp, file); };
save();
const sessions = new Map();
const num = x => Number(x);
const find = (arr,id) => arr.find(x => x.id === num(id));
const ordered = (arr) => arr.sort((a,b) => a.position-b.position || a.id-b.id);
const columnTasks = id => ordered(state.tasks.filter(t => t.column_id === num(id)));
const normalize = id => columnTasks(id).forEach((t,i) => t.position=i+1);
const projectColumns = id => ordered(state.columns.filter(c => c.project_id === num(id)));
const normalizeColumns = id => projectColumns(id).forEach((c,i) => c.position=i+1);
const admin = u => u === 'api' || u?.role === 'app-admin';
const permission = (u,p,write=false) => { if (admin(u)) return true; const m=state.memberships.find(m=>m.project_id===num(p) && m.user_id===u?.id); return !!m && (!write || m.role !== 'project-viewer'); };
const deny = () => { throw new Error('Access denied'); };
const need = (u,p,write=false) => { if (!permission(u,p,write)) deny(); };
const needAdmin = u => { if (!admin(u)) deny(); };
function call(method,p,u) {
 const required = {createProject:['name'], addColumn:['project_id','title'], createUser:['username','password']};
 if ((required[method] || []).some(key => !Object.hasOwn(p,key))) { const e=new Error('Invalid params'); e.code=-32602; throw e; }
 switch(method) {
 case 'createProject': { needAdmin(u); const id=state.next.project++; state.projects.push({id,name:p.name,description:p.description ?? '',is_active:1}); for (const title of ['Backlog','Ready','Work in progress','Done']) state.columns.push({id:state.next.column++,project_id:id,title,position:projectColumns(id).length+1,task_limit:0,description:''}); return id; }
 case 'getProjectById': { const v=find(state.projects,p.project_id); if(v) need(u,v.id); return v || null; }
 case 'getProjectByName': { const v=state.projects.find(x=>x.name===p.name); if(v) need(u,v.id); return v || null; }
 case 'getAllProjects': return state.projects.filter(x=>permission(u,x.id));
 case 'getColumns': need(u,p.project_id); return projectColumns(p.project_id);
 case 'addColumn': { need(u,p.project_id,true); if(!find(state.projects,p.project_id)) return false; const id=state.next.column++; state.columns.push({id,project_id:num(p.project_id),title:p.title,task_limit:num(p.task_limit ?? 0),description:p.description ?? '',position:projectColumns(p.project_id).length+1}); return id; }
 case 'updateColumn': { if (!Object.hasOwn(p,'title')) { const e=new Error('Invalid params'); e.code=-32602; throw e; } const c=find(state.columns,p.column_id); if(!c) return false; need(u,c.project_id,true); c.title=p.title; c.task_limit=num(p.task_limit ?? 0); c.description=p.description ?? ''; return true; }
 case 'changeColumnPosition': { const c=find(state.columns,p.column_id); if(!c || c.project_id!==num(p.project_id)) return false; need(u,c.project_id,true); const list=projectColumns(c.project_id).filter(x=>x.id!==c.id); list.splice(Math.max(0,Math.min(list.length,num(p.position)-1)),0,c); list.forEach((x,i)=>x.position=i+1); return true; }
 case 'removeColumn': { const c=find(state.columns,p.column_id); if(!c) return false; need(u,c.project_id,true); if(columnTasks(c.id).length) return false; state.columns=state.columns.filter(x=>x.id!==c.id); normalizeColumns(c.project_id); return true; }
 case 'createTask': { if (!Object.hasOwn(p,'title')) { const e=new Error('Invalid params'); e.code=-32602; throw e; } need(u,p.project_id,true); const col=p.column_id ? find(state.columns,p.column_id) : projectColumns(p.project_id)[0]; if(!col || col.project_id!==num(p.project_id)) return false; const id=state.next.task++; state.tasks.push({id,title:p.title,project_id:num(p.project_id),column_id:col.id,description:p.description ?? '',color_id:p.color_id ?? '',score:num(p.score ?? 0),priority:num(p.priority ?? 0),is_active:1,position:columnTasks(col.id).length+1,swimlane_id:1}); return id; }
 case 'getTask': { const t=find(state.tasks,p.task_id); if(t) need(u,t.project_id); return t || null; }
 case 'getAllTasks': need(u,p.project_id); return ordered(state.tasks.filter(t=>t.project_id===num(p.project_id) && t.is_active===num(p.status_id ?? 1)));
 case 'updateTask': { const t=find(state.tasks,p.id); if(!t) return false; need(u,t.project_id,true); for(const k of ['title','description','score','priority']) if(Object.hasOwn(p,k)) t[k]=['score','priority'].includes(k) ? num(p[k]) : p[k]; return true; }
 case 'removeTask': { const t=find(state.tasks,p.task_id); if(!t) return false; need(u,t.project_id,true); state.tasks=state.tasks.filter(x=>x.id!==t.id); normalize(t.column_id); return true; }
 case 'closeTask': case 'openTask': { const t=find(state.tasks,p.task_id); if(!t) return false; need(u,t.project_id,true); t.is_active=method==='openTask'?1:0; return true; }
 case 'moveTaskPosition': { const t=find(state.tasks,p.task_id), c=find(state.columns,p.column_id); if(!t || !c || t.project_id!==num(p.project_id) || c.project_id!==t.project_id) return false; need(u,t.project_id,true); const old=t.column_id; const list=columnTasks(c.id).filter(x=>x.id!==t.id); t.column_id=c.id; if(p.swimlane_id !== undefined) t.swimlane_id=num(p.swimlane_id); list.splice(Math.max(0,Math.min(list.length,num(p.position)-1)),0,t); list.forEach((x,i)=>x.position=i+1); if(old!==c.id) normalize(old); return true; }
 case 'createUser': { needAdmin(u); if(state.users.some(x=>x.username===p.username)) return false; const id=state.next.user++; state.users.push({id,username:p.username,password:p.password,name:p.name ?? '',email:p.email ?? '',role:p.role ?? 'app-user'}); return id; }
 case 'addProjectUser': { needAdmin(u); if(!find(state.projects,p.project_id)||!find(state.users,p.user_id)) return false; let m=state.memberships.find(x=>x.project_id===num(p.project_id)&&x.user_id===num(p.user_id)); if(!m) state.memberships.push(m={project_id:num(p.project_id),user_id:num(p.user_id)}); m.role=p.role ?? 'project-member'; return true; }
 default: { const e=new Error('Method not found'); e.code=-32601; throw e; }
 }
}
const esc = x => String(x ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const login = error => `<!doctype html><html><head><title>Sign in</title></head><body><main><h1>Sign in</h1>${error?'<p>Invalid username or password</p>':''}<form method="post" action="/login"><label for="username">Username</label><input id="username" name="username" autocomplete="username"><label for="password">Password</label><input id="password" name="password" type="password" autocomplete="current-password"><button type="submit">Sign in</button></form></main></body></html>`;
const body = req => new Promise((resolve,reject)=>{ let chunks=[], size=0; req.on('data',x=>{chunks.push(x);size+=x.length;if(size>1e7) req.destroy();}); req.on('end',()=>resolve(Buffer.concat(chunks).toString('utf8'))); req.on('error',reject); });
const server=http.createServer(async(req,res)=>{ try {
 const url=new URL(req.url,'http://localhost');
 if(url.pathname==='/jsonrpc.php' && req.method==='POST') { let input; try { input=JSON.parse(await body(req)); } catch { res.writeHead(200,{'Content-Type':'application/json'}); return res.end(JSON.stringify({jsonrpc:'2.0',id:null,error:{code:-32700,message:'Parse error'}})); }
 let user; const auth=req.headers.authorization || ''; if(/^Basic\s/i.test(auth)){ const cred=Buffer.from(auth.slice(6),'base64').toString(); const idx=cred.indexOf(':'); const username=cred.slice(0,idx), password=cred.slice(idx+1); if(username==='jsonrpc' && password==='agrestic-test-token') user='api'; else user=state.users.find(x=>x.username===username && x.password===password); }
 let out; try { if(!user) throw new Error('Authentication failed'); if(!input || input.jsonrpc!=='2.0' || typeof input.method!=='string' || (input.params && (typeof input.params!=='object' || Array.isArray(input.params)))) {const e=new Error('Invalid request');e.code=-32600;throw e;} const result=call(input.method,input.params || {},user); save(); out={jsonrpc:'2.0',id:input.id ?? null,result}; } catch(e) { out={jsonrpc:'2.0',id:input?.id ?? null,error:{code:e.code || -32000,message:e.message}}; } res.writeHead(200,{'Content-Type':'application/json'}); return res.end(JSON.stringify(out)); }
 if(req.method==='POST' && (url.pathname==='/login' || url.pathname==='/')) { const form=new URLSearchParams(await body(req)); const u=state.users.find(x=>x.username===form.get('username') && x.password===form.get('password')); if(!u){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Set-Cookie':'session=; Path=/; HttpOnly; Max-Age=0'}); return res.end(login(true));} const token=crypto.randomBytes(24).toString('hex'); sessions.set(token,u.id); res.writeHead(302,{'Location':'/','Set-Cookie':`session=${token}; Path=/; HttpOnly; SameSite=Lax`}); return res.end(); }
 if(req.method==='GET') { const cookie=(req.headers.cookie || '').split(';').map(x=>x.trim()).find(x=>x.startsWith('session=')); const u=find(state.users,sessions.get(cookie?.slice(8))); res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'}); if(!u) return res.end(login(false)); const pid=num(url.searchParams.get('project_id')); const project=find(state.projects,pid); if(project && permission(u,pid)){ const cols=projectColumns(pid).map(c=>`<section><h2>${esc(c.title)}</h2>${columnTasks(c.id).filter(t=>t.is_active===1).map(t=>`<div>${esc(t.title)}</div>`).join('')}</section>`).join(''); return res.end(`<!doctype html><html><head><title>${esc(project.name)}</title></head><body><main><h1>${esc(project.name)}</h1>${cols}</main></body></html>`); } return res.end(`<!doctype html><html><head><title>Projects</title></head><body><h1>Projects</h1>${state.projects.filter(p=>permission(u,p.id)).map(p=>`<p><a href="/?controller=BoardViewController&amp;action=show&amp;project_id=${p.id}">${esc(p.name)}</a></p>`).join('')}</body></html>`); }
 res.writeHead(404);res.end('Not found');
 } catch(e){res.writeHead(500);res.end('Internal server error');} });
server.listen(port,'127.0.0.1');
process.on('SIGTERM',()=>{save();server.close(()=>process.exit(0));});
