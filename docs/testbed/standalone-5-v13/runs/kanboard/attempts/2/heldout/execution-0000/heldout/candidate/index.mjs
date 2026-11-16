import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
const args=process.argv.slice(2), arg=(n,d)=>{let i=args.indexOf(n);return i<0?d:args[i+1]};
const port=Number(arg('--port','8000')), dir=arg('--data','data'); fs.mkdirSync(dir,{recursive:true}); const file=path.join(dir,'state.json');
let db; try {db=JSON.parse(fs.readFileSync(file,'utf8'))} catch {db={projects:[],columns:[],tasks:[],users:[{id:1,username:'admin',password:'admin',name:'Administrator',email:'',role:'app-admin'}],members:[],next:{project:1,column:1,task:1,user:2}}}
const save=()=>{fs.writeFileSync(file+'.tmp',JSON.stringify(db));fs.renameSync(file+'.tmp',file)};
const sessions=new Map(); const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const by=(arr,id)=>arr.find(x=>Number(x.id)===Number(id)); const cols=p=>db.columns.filter(x=>x.project_id==p).sort((a,b)=>a.position-b.position); const tasks=c=>db.tasks.filter(x=>x.column_id==c).sort((a,b)=>a.position-b.position); const reorder=a=>a.forEach((x,i)=>x.position=i+1); const pubUser=u=>u&&Object.fromEntries(Object.entries(u).filter(([k])=>k!=='password'));
function authorize(u,p,write=false){if(u?.role==='app-admin'||u?.token)return;let m=db.members.find(x=>x.project_id==p&&x.user_id==u?.id);if(!m||(write&&m.role==='project-viewer'))throw Error('Access denied')}
const required={createProject:['name'],getProjectById:['project_id'],getProjectByName:['name'],getColumns:['project_id'],addColumn:['project_id','title'],updateColumn:['column_id','title'],changeColumnPosition:['project_id','column_id','position'],removeColumn:['column_id'],createTask:['title','project_id'],getTask:['task_id'],updateTask:['id'],getAllTasks:['project_id'],removeTask:['task_id'],moveTaskPosition:['project_id','task_id','column_id','position','swimlane_id'],closeTask:['task_id'],openTask:['task_id'],createUser:['username','password'],addProjectUser:['project_id','user_id']};
function validateParams(method,p){
 if(!p || typeof p!=='object' || Array.isArray(p)) throw Error('Invalid params');
 for(const key of required[method]||[]) if(!Object.hasOwn(p,key) || p[key]===null) throw Error('Missing parameter: '+key);
}
function call(method,p,u){let x,y,a; switch(method){
case 'createProject': if(!u.token&&u.role!=='app-admin')throw Error('Access denied'); x={id:db.next.project++,name:p.name,description:p.description??'',is_active:1}; db.projects.push(x); ['Backlog','Ready','Work in progress','Done'].forEach((title,i)=>db.columns.push({id:db.next.column++,project_id:x.id,title,position:i+1,task_limit:0,description:''}));return x.id;
case 'getProjectById': x=by(db.projects,p.project_id);if(x)authorize(u,x.id);return x||null;
case 'getProjectByName': x=db.projects.find(x=>x.name===p.name);if(x)authorize(u,x.id);return x||null;
case 'getAllProjects': return db.projects.filter(x=>{try{authorize(u,x.id);return true}catch{return false}});
case 'getColumns': authorize(u,p.project_id);return cols(p.project_id);
case 'addColumn': authorize(u,p.project_id,true);if(!by(db.projects,p.project_id))return false;x={id:db.next.column++,project_id:Number(p.project_id),title:p.title,task_limit:p.task_limit??0,description:p.description??'',position:cols(p.project_id).length+1};db.columns.push(x);return x.id;
case 'updateColumn': x=by(db.columns,p.column_id);if(!x)return false;authorize(u,x.project_id,true);Object.assign(x,{title:p.title,task_limit:p.task_limit??0,description:p.description??''});return true;
case 'changeColumnPosition': x=by(db.columns,p.column_id);if(!x||x.project_id!=p.project_id)return false;authorize(u,x.project_id,true);a=cols(x.project_id).filter(z=>z!==x);a.splice(Math.max(0,Math.min(a.length,Number(p.position)-1)),0,x);reorder(a);return true;
case 'removeColumn': x=by(db.columns,p.column_id);if(!x)return false;authorize(u,x.project_id,true);if(tasks(x.id).length)return false;db.columns=db.columns.filter(z=>z!==x);reorder(cols(x.project_id));return true;
case 'createTask': authorize(u,p.project_id,true);y=by(db.columns,p.column_id)||(!Number(p.column_id)?cols(p.project_id)[0]:null);if(!y||y.project_id!=p.project_id)return false;x={id:db.next.task++,title:p.title,project_id:Number(p.project_id),column_id:y.id,description:p.description??'',color_id:p.color_id??'',score:p.score??0,priority:p.priority??0,is_active:1,position:tasks(y.id).length+1,swimlane_id:1};db.tasks.push(x);return x.id;
case 'getTask': x=by(db.tasks,p.task_id);if(x)authorize(u,x.project_id);return x||null;
case 'updateTask': x=by(db.tasks,p.id);if(!x)return false;authorize(u,x.project_id,true);for(const k of ['title','description','score','priority'])if(k in p)x[k]=p[k];return true;
case 'getAllTasks': authorize(u,p.project_id);return db.tasks.filter(x=>x.project_id==p.project_id&&x.is_active==(p.status_id??1)).sort((a,b)=>a.column_id-b.column_id||a.position-b.position);
case 'removeTask': x=by(db.tasks,p.task_id);if(!x)return false;authorize(u,x.project_id,true);db.tasks=db.tasks.filter(z=>z!==x);reorder(tasks(x.column_id));return true;
case 'moveTaskPosition': x=by(db.tasks,p.task_id);y=by(db.columns,p.column_id);if(!x||!y||x.project_id!=p.project_id||y.project_id!=p.project_id)return false;authorize(u,x.project_id,true);let old=x.column_id;x.column_id=y.id;x.swimlane_id=Number(p.swimlane_id??x.swimlane_id);a=tasks(y.id).filter(z=>z!==x);a.splice(Math.max(0,Math.min(a.length,Number(p.position)-1)),0,x);reorder(a);if(old!=y.id)reorder(tasks(old));return true;
case 'closeTask': case 'openTask': x=by(db.tasks,p.task_id);if(!x)return false;authorize(u,x.project_id,true);x.is_active=method==='openTask'?1:0;return true;
case 'createUser': if(!u.token&&u.role!=='app-admin')throw Error('Access denied');if(db.users.some(z=>z.username===p.username))return false;x={id:db.next.user++,username:p.username,password:p.password,name:p.name??'',email:p.email??'',role:p.role??'app-user'};db.users.push(x);return x.id;
case 'addProjectUser': if(!u.token&&u.role!=='app-admin')throw Error('Access denied');if(!by(db.projects,p.project_id)||!by(db.users,p.user_id))return false;db.members=db.members.filter(z=>!(z.project_id==p.project_id&&z.user_id==p.user_id));db.members.push({project_id:Number(p.project_id),user_id:Number(p.user_id),role:p.role??'project-member'});return true;
default: throw Error('Method not found');}}
const login=`<!doctype html><html><body><form method="post" action="/login"><label>Username <input name="username" autocomplete="username"></label><label>Password <input name="password" type="password" autocomplete="current-password"></label><button type="submit">Sign in</button></form></body></html>`;
const server=http.createServer(async(req,res)=>{let chunks=[];for await(const c of req)chunks.push(c);let body=Buffer.concat(chunks).toString();let url=new URL(req.url,'http://localhost');if(url.pathname==='/jsonrpc.php'&&req.method==='POST'){
 res.setHeader('Content-Type','application/json');
 const error=(id,code,message)=>({jsonrpc:'2.0',id,error:{code,message}});
 let q;
 try { q=JSON.parse(body); } catch { res.end(JSON.stringify(error(null,-32700,'Parse error'))); return; }
 let auth=req.headers.authorization||'', match=/^Basic\s+([^\s]+)$/i.exec(auth), decoded=match?Buffer.from(match[1],'base64').toString():'';
 let idx=decoded.indexOf(':'),name=idx<0?'':decoded.slice(0,idx),pass=idx<0?'':decoded.slice(idx+1);
 let u=name==='jsonrpc'&&pass==='agrestic-test-token'?{token:true}:db.users.find(x=>x.username===name&&x.password===pass);
 function dispatch(request){
  const id=request && typeof request==='object' && !Array.isArray(request) ? (request.id??null) : null;
  if(!u)return error(id,-32000,'Authentication failed');
  if(!request || typeof request!=='object' || Array.isArray(request) || request.jsonrpc!=='2.0' || typeof request.method!=='string')return error(id,-32600,'Invalid Request');
  const notification=!Object.hasOwn(request,'id');
  try {let params=request.params??{};validateParams(request.method,params);let result=call(request.method,params,u);save();return notification?undefined:{jsonrpc:'2.0',id,result};}
  catch(e){return notification?undefined:error(id,-32000,e.message)}
 }
 if(Array.isArray(q)){let replies=q.length?q.map(dispatch).filter(x=>x!==undefined):error(null,-32600,'Invalid Request');res.end(Array.isArray(replies)&&!replies.length?'':JSON.stringify(replies))}else {let reply=dispatch(q);res.end(reply===undefined?'':JSON.stringify(reply));}
 return;
}
if(url.pathname==='/login'&&req.method==='POST'){let p=new URLSearchParams(body),u=db.users.find(x=>x.username===p.get('username')&&x.password===p.get('password'));if(u){let id=crypto.randomBytes(24).toString('hex');sessions.set(id,u.id);res.setHeader('Set-Cookie',`session=${id}; HttpOnly; Path=/; SameSite=Lax`);res.writeHead(302,{Location:'/'});res.end();}else{res.setHeader('Set-Cookie','session=; Max-Age=0; Path=/');res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end(login)}return}
let sid=(req.headers.cookie||'').split(';').map(s=>s.trim()).find(s=>s.startsWith('session='))?.slice(8),u=by(db.users,sessions.get(sid));res.setHeader('Content-Type','text/html; charset=utf-8');if(!u){res.end(login);return}let project=by(db.projects,url.searchParams.get('project_id'));if(project){try{authorize(u,project.id);res.end(`<!doctype html><html><body><h1>${esc(project.name)}</h1>${cols(project.id).map(c=>`<section><h2>${esc(c.title)}</h2>${tasks(c.id).filter(t=>t.is_active).map(t=>`<article>${esc(t.title)}</article>`).join('')}</section>`).join('')}</body></html>`);return}catch{}}res.end(`<!doctype html><html><body><h1>Projects</h1>${db.projects.filter(p=>{try{authorize(u,p.id);return true}catch{return false}}).map(p=>`<a href="/?controller=BoardViewController&amp;action=show&amp;project_id=${p.id}">${esc(p.name)}</a>`).join('<br>')}</body></html>`)});
server.listen(port,'127.0.0.1');process.on('SIGTERM',()=>{save();server.close(()=>process.exit(0))});
