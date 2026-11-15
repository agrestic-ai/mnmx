import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const args = process.argv.slice(2);
const option = (name, fallback) => { const i = args.indexOf(name); return i < 0 ? fallback : args[i + 1]; };
const port = Number(option('--port', '8000'));
const dir = option('--data', './data');
fs.mkdirSync(dir, { recursive: true });
const file = path.join(dir, 'state.json');
let state;
try { state = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { state = { projects: [], columns: [], tasks: [], users: [{id: 1, username: 'admin', password: 'admin', name: 'Administrator', email: '', role: 'app-admin'}], memberships: [], next: {project: 1, column: 1, task: 1, user: 2} }; }
const save = () => { const tmp = file + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(state)); fs.renameSync(tmp, file); };
save();
const sessions = new Map();
const byId = (arr, id) => arr.find(x => Number(x.id) === Number(id));
const columns = project => state.columns.filter(c => Number(c.project_id) === Number(project)).sort((a,b) => a.position-b.position);
const taskList = (project, column, swimlane = 1, status = 1) => state.tasks.filter(t => Number(t.project_id) === Number(project) && Number(t.column_id) === Number(column) && Number(t.swimlane_id) === Number(swimlane) && Number(t.is_active) === Number(status)).sort((a,b) => a.position-b.position);
const renumber = list => list.forEach((x,i) => x.position = i+1);
const admin = user => user === 'app' || user?.role === 'app-admin';
function role(user, project) { if (admin(user)) return 'project-manager'; return state.memberships.find(m => Number(m.project_id) === Number(project) && m.user_id === user?.id)?.role; }
function requireRead(user, project) { if (!role(user, project)) throw new Error('Access denied'); }
function requireWrite(user, project) { const r = role(user, project); if (!r || r === 'project-viewer') throw new Error('Access denied'); }
function requireAdmin(user) { if (!admin(user)) throw new Error('Access denied'); }
function rpc(method, p, user) {
  let x, project, list;
  switch (method) {
    case 'createProject':
      requireAdmin(user); x = {id: state.next.project++, name: p.name, description: p.description || '', is_active: 1}; state.projects.push(x);
      for (const title of ['Backlog','Ready','Work in progress','Done']) state.columns.push({id: state.next.column++, project_id: x.id, title, position: columns(x.id).length+1, task_limit: 0, description: ''}); return x.id;
    case 'getProjectById': x = byId(state.projects,p.project_id); if (x) requireRead(user,x.id); return x || null;
    case 'getProjectByName': x = state.projects.find(v => v.name === p.name); if (x) requireRead(user,x.id); return x || null;
    case 'getAllProjects': return state.projects.filter(v => role(user,v.id));
    case 'getColumns': requireRead(user,p.project_id); return columns(p.project_id);
    case 'addColumn': requireWrite(user,p.project_id); if (!byId(state.projects,p.project_id)) return false; x = {id: state.next.column++,project_id:Number(p.project_id),title:p.title,task_limit:Number(p.task_limit || 0),description:p.description || '',position:columns(p.project_id).length+1}; state.columns.push(x); return x.id;
    case 'updateColumn': x=byId(state.columns,p.column_id); if (!x) return false; requireWrite(user,x.project_id); x.title=p.title; x.task_limit=Number(p.task_limit ?? 0); x.description=p.description ?? ''; return true;
    case 'changeColumnPosition': x=byId(state.columns,p.column_id); if (!x || Number(x.project_id)!==Number(p.project_id)) return false; requireWrite(user,x.project_id); list=columns(p.project_id).filter(c=>c!==x); list.splice(Math.max(0,Math.min(list.length,Number(p.position)-1)),0,x); renumber(list); return true;
    case 'removeColumn': x=byId(state.columns,p.column_id); if (!x) return false; requireWrite(user,x.project_id); if (state.tasks.some(t=>t.column_id===x.id)) return false; state.columns=state.columns.filter(c=>c!==x); renumber(columns(x.project_id)); return true;
    case 'createTask': requireWrite(user,p.project_id); project=byId(state.projects,p.project_id); if (!project) return false; x=Number(p.column_id) ? byId(state.columns,p.column_id) : columns(p.project_id)[0]; if (!x || Number(x.project_id)!==Number(p.project_id)) return false; list=taskList(project.id,x.id); x={id:state.next.task++,title:p.title,project_id:project.id,column_id:x.id,description:p.description || '',color_id:p.color_id || '',score:Number(p.score || 0),priority:Number(p.priority || 0),is_active:1,position:list.length+1,swimlane_id:1}; state.tasks.push(x); return x.id;
    case 'getTask': x=byId(state.tasks,p.task_id); if (x) requireRead(user,x.project_id); return x || null;
    case 'getAllTasks': requireRead(user,p.project_id); return state.tasks.filter(t=>Number(t.project_id)===Number(p.project_id) && Number(t.is_active)===Number(p.status_id ?? 1)).sort((a,b)=>a.position-b.position);
    case 'updateTask': x=byId(state.tasks,p.id); if (!x) return false; requireWrite(user,x.project_id); for (const k of ['title','description','score','priority']) if (p[k] !== undefined) x[k]=p[k]; return true;
    case 'removeTask': x=byId(state.tasks,p.task_id); if (!x) return false; requireWrite(user,x.project_id); state.tasks=state.tasks.filter(t=>t!==x); renumber(taskList(x.project_id,x.column_id,x.swimlane_id,x.is_active)); return true;
    case 'closeTask': case 'openTask': x=byId(state.tasks,p.task_id); if (!x) return false; requireWrite(user,x.project_id); { const status=method==='openTask'?1:0; if (x.is_active!==status) { const previous=x.is_active; x.is_active=status; renumber(taskList(x.project_id,x.column_id,x.swimlane_id,previous)); x.position=taskList(x.project_id,x.column_id,x.swimlane_id,status).filter(t=>t!==x).length+1; } } return true;
    case 'moveTaskPosition': x=byId(state.tasks,p.task_id); project=byId(state.columns,p.column_id); if (!x || !project || Number(x.project_id)!==Number(p.project_id) || Number(project.project_id)!==Number(p.project_id)) return false; requireWrite(user,x.project_id); list=taskList(x.project_id,x.column_id,x.swimlane_id,x.is_active).filter(t=>t!==x); renumber(list); x.column_id=project.id; x.swimlane_id=Number(p.swimlane_id || 1); list=taskList(x.project_id,x.column_id,x.swimlane_id,x.is_active).filter(t=>t!==x); list.splice(Math.max(0,Math.min(list.length,Number(p.position)-1)),0,x); renumber(list); return true;
    case 'createUser': requireAdmin(user); if (state.users.some(u=>u.username===p.username)) return false; x={id:state.next.user++,username:p.username,password:p.password,name:p.name || '',email:p.email || '',role:p.role || 'app-user'}; state.users.push(x); return x.id;
    case 'addProjectUser': requireAdmin(user); if (!byId(state.projects,p.project_id) || !byId(state.users,p.user_id)) return false; x=state.memberships.find(m=>Number(m.project_id)===Number(p.project_id)&&Number(m.user_id)===Number(p.user_id)); if (!x) {x={project_id:Number(p.project_id),user_id:Number(p.user_id)};state.memberships.push(x);} x.role=p.role || 'project-member'; return true;
    default: throw new Error('Method not found');
  }
}
function basic(req) { const h=req.headers.authorization || ''; if (!h.startsWith('Basic ')) return null; const s=Buffer.from(h.slice(6),'base64').toString(); const i=s.indexOf(':'); if (i<0) return null; const name=s.slice(0,i), pass=s.slice(i+1); if (name==='jsonrpc' && pass==='agrestic-test-token') return 'app'; return state.users.find(u=>u.username===name&&u.password===pass) || null; }
const esc = s => String(s ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const page = body => `<!doctype html><html><head><meta charset="utf-8"><title>Kanboard</title></head><body>${body}</body></html>`;
const login = msg => page(`${msg ? `<p>${esc(msg)}</p>` : ''}<form method="post" action="/"><label for="username">Username</label><input id="username" name="username" autocomplete="username"><label for="password">Password</label><input id="password" name="password" type="password" autocomplete="current-password"><button type="submit">Sign in</button></form>`);
const server=http.createServer(async (req,res)=>{
  let body=''; for await (const chunk of req) {body+=chunk; if (body.length>1e6) {res.writeHead(413);res.end();return;}}
  const url=new URL(req.url,'http://localhost');
  if (url.pathname==='/jsonrpc.php' && req.method==='POST') {
    res.setHeader('Content-Type','application/json'); let data; try {data=JSON.parse(body);} catch {res.end(JSON.stringify({jsonrpc:'2.0',id:null,error:{code:-32700,message:'Parse error'}}));return;}
    const user=basic(req); if (!user) {res.end(JSON.stringify({jsonrpc:'2.0',id:data.id ?? null,error:{code:-32600,message:'Authentication failed'}}));return;}
    try {const result=rpc(data.method,data.params || {},user); save(); res.end(JSON.stringify({jsonrpc:'2.0',id:data.id ?? null,result}));} catch(e) {res.end(JSON.stringify({jsonrpc:'2.0',id:data.id ?? null,error:{code:e.message==='Method not found'?-32601:-32000,message:e.message}}));} return;
  }
  if (url.pathname !== '/') {res.writeHead(404);res.end('Not found');return;}
  res.setHeader('Content-Type','text/html; charset=utf-8');
  if (req.method==='POST') {const p=new URLSearchParams(body); const user=state.users.find(u=>u.username===p.get('username')&&u.password===p.get('password')); if (!user) {res.end(login('Invalid username or password'));return;} const token=crypto.randomBytes(24).toString('hex'); sessions.set(token,user.id); res.writeHead(302,{'Set-Cookie':`session=${token}; HttpOnly; SameSite=Lax; Path=/`,'Location':'/'});res.end();return;}
  const token=(req.headers.cookie || '').split(';').map(v=>v.trim()).find(v=>v.startsWith('session='))?.slice(8); const user=byId(state.users,sessions.get(token)); if (!user) {res.end(login());return;}
  if (url.searchParams.get('controller')==='BoardViewController' && url.searchParams.get('action')==='show') {const project=byId(state.projects,url.searchParams.get('project_id')); if (!project || !role(user,project.id)) {res.writeHead(403);res.end(page('Access denied'));return;} const content=columns(project.id).map(c=>`<section><h2>${esc(c.title)}</h2>${taskList(project.id,c.id).filter(t=>t.is_active).map(t=>`<article>${esc(t.title)}</article>`).join('')}</section>`).join(''); res.end(page(`<h1>${esc(project.name)}</h1>${content}`));return;}
  res.end(page(`<h1>Projects</h1>${state.projects.filter(p=>role(user,p.id)).map(p=>`<p><a href="/?controller=BoardViewController&amp;action=show&amp;project_id=${p.id}">${esc(p.name)}</a></p>`).join('')}`));
});
server.listen(port,'127.0.0.1');
process.on('SIGTERM',()=>{save();server.close(()=>process.exit(0));});
