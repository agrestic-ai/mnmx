import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const args = process.argv.slice(2); const opt = (key, fallback) => { const i=args.indexOf(key); return i<0 ? fallback : args[i+1]; };
const port=Number(opt('--port','8000')), dir=opt('--data','./data'); fs.mkdirSync(dir,{recursive:true}); const file=path.join(dir,'state.json');
let db; try { db=JSON.parse(fs.readFileSync(file,'utf8')); } catch(e) { if(e.code!=='ENOENT') throw e; db={projects:[],columns:[],tasks:[],users:[{id:1,username:'admin',password:'admin',name:'Administrator',email:'',role:'app-admin'}],memberships:[],next:{project:1,column:1,task:1,user:2}}; }
function save(){ const tmp=file+'.tmp'; fs.writeFileSync(tmp,JSON.stringify(db)); fs.renameSync(tmp,file); }
const sessions=new Map(); const byId=(arr,id)=>arr.find(x=>x.id==id); const project=id=>byId(db.projects,id); const column=id=>byId(db.columns,id); const task=id=>byId(db.tasks,id); const cols=id=>db.columns.filter(c=>c.project_id==id).sort((a,b)=>a.position-b.position); const tasks=id=>db.tasks.filter(t=>t.column_id==id).sort((a,b)=>a.position-b.position||a.id-b.id);
function reorder(list){list.forEach((x,i)=>x.position=i+1)}
function access(user,pid,write=false){ if(user.app || user.role==='app-admin') return true; const m=db.memberships.find(m=>m.project_id==pid&&m.user_id==user.id); return !!m && (!write || m.role!=='project-viewer'); }
function requireAccess(user,pid,write=false){if(!project(pid)||!access(user,pid,write)) throw Error('Access denied');}
function admin(user){if(!user.app&&user.role!=='app-admin') throw Error('Access denied');}
const requiredParams={createProject:['name'],getProjectById:['project_id'],getProjectByName:['name'],getColumns:['project_id'],addColumn:['project_id','title'],updateColumn:['column_id','title'],changeColumnPosition:['project_id','column_id','position'],removeColumn:['column_id'],createTask:['title','project_id'],getTask:['task_id'],getAllTasks:['project_id'],updateTask:['id'],removeTask:['task_id'],closeTask:['task_id'],openTask:['task_id'],moveTaskPosition:['project_id','task_id','column_id','position','swimlane_id'],createUser:['username','password'],addProjectUser:['project_id','user_id']};
function invoke(method,p,u){let x, list; switch(method){
case 'createProject': admin(u); if(!p.name) return false; x={id:db.next.project++,name:p.name,description:p.description??''}; db.projects.push(x); ['Backlog','Ready','Work in progress','Done'].forEach((title,i)=>db.columns.push({id:db.next.column++,project_id:x.id,title,position:i+1,task_limit:0,description:''})); return x.id;
case 'getProjectById': x=project(p.project_id); if(x) requireAccess(u,x.id); return x||null;
case 'getProjectByName': x=db.projects.find(x=>x.name===p.name); if(x) requireAccess(u,x.id); return x||null;
case 'getAllProjects': return db.projects.filter(x=>access(u,x.id));
case 'getColumns': requireAccess(u,p.project_id); return cols(p.project_id);
case 'addColumn': requireAccess(u,p.project_id,true); x={id:db.next.column++,project_id:Number(p.project_id),title:p.title,task_limit:p.task_limit??0,description:p.description??'',position:cols(p.project_id).length+1}; db.columns.push(x); return x.id;
case 'updateColumn': x=column(p.column_id); if(!x)return false; requireAccess(u,x.project_id,true); x.title=p.title; x.task_limit=p.task_limit??0; x.description=p.description??''; return true;
case 'changeColumnPosition': x=column(p.column_id); if(!x||x.project_id!=p.project_id)return false; requireAccess(u,x.project_id,true); list=cols(x.project_id).filter(c=>c!==x); list.splice(Math.max(0,Math.min(list.length,Number(p.position)-1)),0,x); reorder(list); return true;
case 'removeColumn': x=column(p.column_id); if(!x)return false; requireAccess(u,x.project_id,true); if(tasks(x.id).length)return false; db.columns=db.columns.filter(c=>c!==x); reorder(cols(x.project_id)); return true;
case 'createTask': requireAccess(u,p.project_id,true); x=p.column_id ? column(p.column_id) : cols(p.project_id)[0]; if(!x||x.project_id!=p.project_id||!p.title)return false; {let t={id:db.next.task++,title:p.title,project_id:Number(p.project_id),column_id:x.id,description:p.description??'',color_id:p.color_id??'',score:p.score??0,priority:p.priority??0,is_active:1,position:tasks(x.id).length+1,swimlane_id:1}; db.tasks.push(t); return t.id;}
case 'getTask': x=task(p.task_id); if(x)requireAccess(u,x.project_id); return x||null;
case 'getAllTasks': requireAccess(u,p.project_id); return db.tasks.filter(t=>t.project_id==p.project_id&&t.is_active==(p.status_id??1)).sort((a,b)=>a.column_id-b.column_id||a.position-b.position);
case 'updateTask': x=task(p.id); if(!x)return false; requireAccess(u,x.project_id,true); for(const k of ['title','description','score','priority']) if(Object.hasOwn(p,k))x[k]=p[k]; return true;
case 'removeTask': x=task(p.task_id); if(!x)return false; requireAccess(u,x.project_id,true); db.tasks=db.tasks.filter(t=>t!==x); reorder(tasks(x.column_id)); return true;
case 'closeTask': case 'openTask': x=task(p.task_id); if(!x)return false; requireAccess(u,x.project_id,true); x.is_active=method==='openTask'?1:0; return true;
case 'moveTaskPosition': x=task(p.task_id); {const dest=column(p.column_id); if(!x||!dest||x.project_id!=p.project_id||dest.project_id!=p.project_id)return false; requireAccess(u,p.project_id,true); const old=x.column_id; list=tasks(dest.id).filter(t=>t!==x); x.column_id=dest.id; if(p.swimlane_id!=null)x.swimlane_id=Number(p.swimlane_id); list.splice(Math.max(0,Math.min(list.length,Number(p.position)-1)),0,x); reorder(list); if(old!=dest.id)reorder(tasks(old)); return true;}
case 'createUser': admin(u); if(!p.username||db.users.some(x=>x.username===p.username))return false; x={id:db.next.user++,username:p.username,password:p.password,name:p.name??'',email:p.email??'',role:p.role??'app-user'}; db.users.push(x); return x.id;
case 'addProjectUser': admin(u); if(!project(p.project_id)||!byId(db.users,p.user_id))return false; x=db.memberships.find(m=>m.project_id==p.project_id&&m.user_id==p.user_id); if(x)x.role=p.role??'project-member'; else db.memberships.push({project_id:Number(p.project_id),user_id:Number(p.user_id),role:p.role??'project-member'}); return true;
default: throw Error('Method not found'); }}
function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function html(res,body,status=200,headers={}){res.writeHead(status,{'Content-Type':'text/html; charset=utf-8',...headers});res.end('<!doctype html><html><head><meta charset="utf-8"><title>Kanboard</title></head><body>'+body+'</body></html>');}
function login(res,failed=false){html(res,`${failed?'<p>Invalid username or password</p>':''}<h1>Sign in</h1><form method="post" action="/"><label for="username">Username</label><input id="username" name="username" autocomplete="username"><label for="password">Password</label><input id="password" name="password" type="password" autocomplete="current-password"><button type="submit">Sign in</button></form>`);}
function rpcError(id, code, message) {
  return { jsonrpc: '2.0', id, error: { code, message } };
}

function rpcUser(header = '') {
  if (!/^Basic\s+/i.test(header)) return;
  const pair = Buffer.from(header.replace(/^Basic\s+/i, ''), 'base64').toString();
  const separator = pair.indexOf(':');
  if (separator < 0) return;
  const username = pair.slice(0, separator);
  const password = pair.slice(separator + 1);
  if (username === 'jsonrpc' && password === 'agrestic-test-token') return { app: true };
  return db.users.find(user => user.username === username && user.password === password);
}

function respondToRpc(req, res, body) {
  const send = (status, response) => {
    res.writeHead(status, { 'Content-Type': 'application/json' });
    res.end(response === undefined ? undefined : JSON.stringify(response));
  };
  // Capture the exact number token by its owning object. Named arguments still
  // arrive at existing methods with their usual types.
  const numericIds = new WeakMap();
  let request;
  try {
    request = JSON.parse(body, function (key, value, context) {
      if (key === 'id' && typeof value === 'number') {
        numericIds.set(this, JSON.rawJSON(context.source));
      }
      return value;
    });
  } catch {
    return send(400, rpcError(null, -32700, 'Parse error'));
  }

  const user = rpcUser(req.headers.authorization);
  const dispatch = call => {
    const object = call !== null && typeof call === 'object' && !Array.isArray(call);
    const hasId = object && Object.hasOwn(call, 'id');
    const id = hasId ? numericIds.get(call) ?? call.id : null;
    if (!user) return rpcError(id, -32000, 'Authentication failed');
    if (!object || call.jsonrpc !== '2.0' || typeof call.method !== 'string') {
      return rpcError(id, -32600, 'Invalid Request');
    }

    const { method, params = {} } = call;
    let reply;
    if (!params || typeof params !== 'object' || Array.isArray(params) ||
        (Object.hasOwn(requiredParams, method) && requiredParams[method].some(key => !Object.hasOwn(params, key)))) {
      reply = rpcError(id, -32602, 'Invalid params');
    } else {
      try {
        const result = invoke(method, params, user);
        save();
        reply = { jsonrpc: '2.0', id, result };
      } catch (error) {
        reply = rpcError(id, error.message === 'Method not found' ? -32601 : -32000, error.message);
      }
    }
    // An omitted ID makes this a notification. An explicit null still gets
    // a response. The invocation above applies notification mutations too.
    return hasId ? reply : undefined;
  };

  if (!Array.isArray(request)) return send(200, dispatch(request));
  if (request.length === 0) return send(200, rpcError(null, -32600, 'Invalid Request'));
  const replies = request.map(dispatch).filter(reply => reply !== undefined);
  return send(200, replies.length ? replies : undefined);
}

const server=http.createServer(async(req,res)=>{try{let chunks=[]; for await(const c of req)chunks.push(c); const body=Buffer.concat(chunks).toString(); const url=new URL(req.url,'http://localhost'); if(url.pathname==='/jsonrpc.php'&&req.method==='POST') return respondToRpc(req, res, body);
if(url.pathname==='/'){const cookie=(req.headers.cookie||'').split(';').map(s=>s.trim()).find(s=>s.startsWith('session=')); let u=cookie&&byId(db.users,sessions.get(cookie.slice(8))); if(req.method==='POST'){const form=new URLSearchParams(body); u=db.users.find(x=>x.username===form.get('username')&&x.password===form.get('password')); if(!u)return login(res,true); const token=crypto.randomBytes(24).toString('hex'); sessions.set(token,u.id); res.writeHead(303,{'Set-Cookie':`session=${token}; HttpOnly; SameSite=Lax; Path=/`,'Location':'/'}); return res.end();} if(!u)return login(res); if(url.searchParams.get('controller')==='BoardViewController'){const pid=url.searchParams.get('project_id'), pr=project(pid); if(!pr||!access(u,pid))return html(res,'<h1>Access denied</h1>',403); return html(res,`<h1>${esc(pr.name)}</h1><main>${cols(pid).map(c=>`<section><h2>${esc(c.title)}</h2>${tasks(c.id).filter(t=>t.is_active==1).map(t=>`<article>${esc(t.title)}</article>`).join('')}</section>`).join('')}</main>`);} return html(res,`<h1>Projects</h1>${db.projects.filter(p=>access(u,p.id)).map(p=>`<p><a href="/?controller=BoardViewController&amp;action=show&amp;project_id=${p.id}">${esc(p.name)}</a></p>`).join('')}`); } res.writeHead(404); res.end('Not found');}catch(e){res.writeHead(500);res.end('Internal error');}});
server.listen(port,'127.0.0.1'); process.on('SIGTERM',()=>{save();server.close(()=>process.exit(0));});
