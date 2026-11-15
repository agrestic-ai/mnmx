import fs from 'node:fs';

try {
  const args=process.argv.slice(2), vars=Object.create(null); let compact=false, raw=false, slurp=false, nullInput=false, exitStatus=false, filter;
  for(let i=0;i<args.length;i++) { const a=args[i];
    if(a==='--arg'||a==='--argjson') { if(i+2>=args.length) throw Error('missing argument'); const n=args[++i], v=args[++i]; vars[n]=a==='--arg'?v:JSON.parse(v); }
    else if(a.startsWith('-') && a!=='-' && !/^-\d/.test(a) && filter===undefined) { for(const c of a.slice(1)) { if(c==='c') compact=true; else if(c==='r') raw=true; else if(c==='s') slurp=true; else if(c==='n') nullInput=true; else if(c==='e') exitStatus=true; else throw Error('unknown option'); } }
    else if(filter===undefined) filter=a; else throw Error('unexpected argument');
  }
  if(filter===undefined) throw Error('missing filter');
  const tokens=[]; let pos=0;
  while(pos<filter.length) { const rest=filter.slice(pos); const ws=rest.match(/^\s+/); if(ws){pos+=ws[0].length;continue;}
    const str=rest.match(/^"(?:\\.|[^"\\])*"/s); if(str){tokens.push({type:'literal',value:JSON.parse(str[0])});pos+=str[0].length;continue;}
    const num=rest.match(/^(?:\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)/); if(num){tokens.push({type:'literal',value:Number(num[0])});pos+=num[0].length;continue;}
    const id=rest.match(/^\$?[A-Za-z_][A-Za-z_0-9]*/); if(id){tokens.push({type:'id',value:id[0]});pos+=id[0].length;continue;}
    const op=rest.match(/^(\/\/|==|!=|>=|<=|[.\[\]{}():,|+*\/<>-])/); if(op){tokens.push({type:op[0],value:op[0]});pos+=op[0].length;continue;} throw Error('invalid filter syntax');
  }
  let p=0; const peek=()=>tokens[p]?.type; const take=t=>{if(peek()!==t) throw Error('expected '+t);return tokens[p++];};
  const truth=x=>x!==false&&x!==null;
  const bin=(op,l,r)=>({kind:'bin',op,l,r});
  function parse(min=0, stopComma=false){ let a=primary(); const prec={'|':1,',':2,'//':3,'or':4,'and':5,'==':6,'!=':6,'>':6,'>=':6,'<':6,'<=':6,'+':7,'-':7,'*':8,'/':8};
    let compared=false; while(true){const tok=tokens[p], op=tok?.type==='id'?tok.value:tok?.type, n=prec[op]; if(n===undefined||n<min||(stopComma&&op===','))break; if(n===6){if(compared)throw Error('unexpected comparison operator');compared=true;} p++; const b=parse(n+1,stopComma); a=bin(op,a,b); } return a; }
  function primary(){let a; const t=tokens[p++]; if(!t)throw Error('expected expression');
    if(t.type==='literal') a={kind:'literal',value:t.value};
    else if(t.type==='-') a={kind:'neg',a:parse(9)};
    else if(t.type==='.') {a={kind:'identity'}; if(peek()==='id'){a={kind:'access',a,key:tokens[p++].value};} }
    else if(t.type==='('){a=parse();take(')');}
    else if(t.type==='['){if(peek()===']')a={kind:'array',a:null};else a={kind:'array',a:parse()};take(']');}
    else if(t.type==='{'){const fields=[]; while(peek()!=='}'){const k=tokens[p++];if(!k||!(k.type==='id'||k.type==='literal'&&typeof k.value==='string'))throw Error('invalid object key');take(':');fields.push([k.value,parse(0,true)]);if(peek()!==',')break;p++;}take('}');a={kind:'object',fields};}
    else if(t.type==='id') {if(t.value[0]==='$')a={kind:'var',name:t.value.slice(1)}; else if(['true','false','null'].includes(t.value))a={kind:'literal',value:t.value==='null'?null:t.value==='true'}; else {let arg=null;if(peek()==='('){p++;arg=parse();take(')');}a={kind:'call',name:t.value,arg};}}
    else throw Error('invalid expression');
    while(true){if(peek()==='.') {p++;const key=take('id').value;a={kind:'access',a,key};} else if(peek()==='['){p++;if(peek()===']'){p++;a={kind:'iter',a};}else{let sign=1;if(peek()==='-'){p++;sign=-1;}const key=take('literal').value;if(!(typeof key==='string'||Number.isInteger(key)))throw Error('invalid index');take(']');a={kind:'access',a,key:typeof key==='number'?sign*key:key};}}else break;} return a; }
  const ast=parse(); if(p!==tokens.length)throw Error('unexpected token');
  const cmp=(a,b)=>{if(typeof a==='string'&&typeof b==='string'){const aa=Array.from(a, c=>c.codePointAt(0)), bb=Array.from(b, c=>c.codePointAt(0)); for(let i=0;i<Math.min(aa.length,bb.length);i++)if(aa[i]!==bb[i])return aa[i]<bb[i]?-1:1;return Math.sign(aa.length-bb.length);}return a<b?-1:a>b?1:0;};
  function evalNode(n,x){switch(n.kind){
    case 'identity':return [x];case 'literal':return [n.value];case 'var':if(!Object.hasOwn(vars,n.name))throw Error('undefined variable');return [vars[n.name]];
    case 'neg':return evalNode(n.a,x).map(v=>-v);
    case 'access':return evalNode(n.a,x).map(v=>{if(v===null)return null;let k=n.key;if(Array.isArray(v)&&typeof k==='number'&&k<0)k+=v.length;return Object.hasOwn(Object(v),k)?v[k]:null;});
    case 'iter':return evalNode(n.a,x).flatMap(v=>Array.isArray(v)?v:Object.values(v));
    case 'array':return [n.a?evalNode(n.a,x):[]];
    case 'object':{const o={};for(const [k,v] of n.fields){const values=evalNode(v,x);if(!values.length)return [];Object.defineProperty(o,k,{value:values[0],enumerable:true,writable:true,configurable:true});}return [o];}
    case 'bin':{const {op,l,r}=n; if(op==='|')return evalNode(l,x).flatMap(v=>evalNode(r,v)); if(op===',')return [...evalNode(l,x),...evalNode(r,x)]; if(op==='//'){const a=evalNode(l,x).filter(truth);return a.length?a:evalNode(r,x);} const out=[];if(op==='and'||op==='or'){for(const a of evalNode(l,x)){if(op==='and'&&!truth(a)){out.push(false);continue;}if(op==='or'&&truth(a)){out.push(true);continue;}for(const b of evalNode(r,x))out.push(op==='and'?truth(a)&&truth(b):truth(a)||truth(b));}return out;} for(const b of evalNode(r,x)){for(const a of evalNode(l,x)){let v;switch(op){case 'and':v=truth(a)&&truth(b);break;case 'or':v=truth(a)||truth(b);break;case '==':v=JSON.stringify(a)===JSON.stringify(b);break;case '!=':v=JSON.stringify(a)!==JSON.stringify(b);break;case '>':v=cmp(a,b)>0;break;case '>=':v=cmp(a,b)>=0;break;case '<':v=cmp(a,b)<0;break;case '<=':v=cmp(a,b)<=0;break;case '+':v=a===null?b:b===null?a:Array.isArray(a)&&Array.isArray(b)?a.concat(b):a+b;break;case '-':v=a-b;break;case '*':v=a*b;break;case '/':if(b===0)throw Error('division by zero');v=a/b;break;}out.push(v);}}return out;}
    case 'call':{const f=n.name, arg=n.arg;if(f==='empty')return [];if(f==='select'){if(!arg)throw Error('missing argument');return evalNode(arg,x).filter(truth).map(()=>x);}if(f==='map'){if(!Array.isArray(x)||!arg)throw Error('invalid map');return [x.flatMap(v=>evalNode(arg,v))];}if(f==='length')return [typeof x==='string'?[...x].length:Array.isArray(x)?x.length:x&&typeof x==='object'?Object.keys(x).length:x===null?0:Math.abs(x)];if(f==='keys')return [Array.isArray(x)?x.map((_,i)=>i):Object.keys(x).sort()];if(f==='sort')return [[...x].sort(cmp)];if(f==='unique'){const sorted=[...x].sort(cmp);return [sorted.filter((v,i)=>i===0||cmp(v,sorted[i-1])!==0)];}if(f==='sort_by'||f==='group_by'){if(!arg)throw Error('missing argument');const pairs=x.map((v,i)=>({v,i,k:evalNode(arg,v)[0]})).sort((a,b)=>cmp(a.k,b.k)||a.i-b.i);if(f==='sort_by')return [pairs.map(y=>y.v)];const groups=[];for(const y of pairs){if(!groups.length||cmp(groups.at(-1).k,y.k)!==0)groups.push({k:y.k,items:[]});groups.at(-1).items.push(y.v);}return [groups.map(g=>g.items)];}if(f==='add')return [x.length?x.reduce((a,b)=>a+b):null];throw Error('unknown function '+f);}
  }}
  function inputs(s){const out=[];let i=0;while(i<s.length){while(/\s/.test(s[i]??'')&&i<s.length)i++;if(i>=s.length)break;const start=i,c=s[i];if(c==='{'||c==='['){let stack=[],string=false,escape=false;for(;i<s.length;i++){const ch=s[i];if(string){if(escape)escape=false;else if(ch==='\\')escape=true;else if(ch==='"')string=false;}else if(ch==='"')string=true;else if(ch==='{'||ch==='[')stack.push(ch);else if(ch==='}'||ch===']'){const open=stack.pop();if((ch==='}'&&open!=='{')||(ch===']'&&open!=='['))throw Error('invalid JSON');if(!stack.length){i++;break;}}}if(stack.length||string)throw Error('invalid JSON');}else if(c==='"'){i++;let esc=false,closed=false;for(;i<s.length;i++){if(esc)esc=false;else if(s[i]==='\\')esc=true;else if(s[i]==='"'){i++;closed=true;break;}}if(!closed)throw Error('invalid JSON');}else{while(i<s.length&&!/\s/.test(s[i]))i++;}out.push(JSON.parse(s.slice(start,i)));}return out;}
  const data=nullInput?[null]:inputs(fs.readFileSync(0,'utf8'));const source=slurp&&!nullInput?[data]:data;let last, count=0;for(const value of source){for(const result of evalNode(ast,value)){count++;last=result;process.stdout.write((raw&&typeof result==='string'?result:JSON.stringify(result,null,compact?0:2))+'\n');}}if(exitStatus)process.exitCode=count===0?4:truth(last)?0:1;
} catch(e){console.error('jq: '+e.message);process.exitCode=2;}
