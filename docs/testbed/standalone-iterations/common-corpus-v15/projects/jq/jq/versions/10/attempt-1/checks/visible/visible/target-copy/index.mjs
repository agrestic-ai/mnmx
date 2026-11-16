import fs from 'node:fs';

try {
  const args=process.argv.slice(2); let compact=false,raw=false,slurp=false,nul=false,exitStatus=false, filter; const vars=Object.create(null);
  for(let i=0;i<args.length;i++) { let a=args[i]; if(filter!==undefined) throw Error('unexpected argument');
    if(a==='--arg'||a==='--argjson') { if(i+2>=args.length) throw Error('missing argument'); const name=args[++i], value=args[++i]; vars[name]=a==='--arg'?value:JSON.parse(value); }
    else if(/^-[crsne]+$/.test(a)) for(const c of a.slice(1)) { if(c==='c')compact=true; if(c==='r')raw=true; if(c==='s')slurp=true; if(c==='n')nul=true; if(c==='e')exitStatus=true; }
    else filter=a;
  }
  if(filter===undefined) throw Error('missing filter');
  const tokens=[]; let pos=0;
  while(pos<filter.length) { if(/\s/.test(filter[pos])) {pos++;continue;} const start=pos, s=filter.slice(pos); let m;
    if(filter[pos]==='"') { pos++; let esc=false; while(pos<filter.length) {let c=filter[pos++]; if(esc)esc=false; else if(c==='\\')esc=true; else if(c==='"')break;} const text=filter.slice(start,pos); tokens.push({v:JSON.parse(text),type:'str',start,end:pos}); continue; }
    if((m=s.match(/^(?:\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)/))) {pos+=m[0].length;tokens.push({v:Number(m[0]),type:'num',start,end:pos});continue;}
    if((m=s.match(/^\$[A-Za-z_][A-Za-z0-9_]*/))) {pos+=m[0].length;tokens.push({v:m[0].slice(1),type:'var',start,end:pos});continue;}
    if((m=s.match(/^[A-Za-z_][A-Za-z0-9_]*/))) {pos+=m[0].length;tokens.push({v:m[0],type:'id',start,end:pos});continue;}
    if((m=s.match(/^(\/\/|==|!=|<=|>=|[.\[\]{}():,|+*\/<>-])/))) {pos+=m[0].length;tokens.push({v:m[0],type:'sym',start,end:pos});continue;} throw Error('invalid token');
  }
  let p=0; const peek=()=>tokens[p]?.type==='str'||tokens[p]?.type==='num'||tokens[p]?.type==='var'?undefined:tokens[p]?.v, take=v=>{if(peek()===v){p++;return true}return false}, need=v=>{if(!take(v))throw Error('expected '+v)};
  const node=(type,...a)=>({type,a});
  function parse(min=0, stopComma=false) { let left=prefix(); const prec={ '|':1, ',':2, '//':3, or:4, and:5, '==':6,'!=':6,'<':6,'>':6,'<=':6,'>=':6,'+':7,'-':7,'*':8,'/':8 }; let compared=false;
    while(true) {let op=peek(), n=Object.hasOwn(prec,op)?prec[op]:undefined; if(n===undefined||n<min||(stopComma&&op===','))break; if(n===6&&compared)throw Error('chained comparison'); p++; let right=parse(n+1,stopComma); left=node('bin',op,left,right); if(n===6)compared=true; } return left;
  }
  function prefix() {if(take('-')) return node('neg',parse(9)); let t=tokens[p++]; if(!t)throw Error('expected expression'); let x;
    if(t.type==='sym'&&t.v==='.') {x=node('id'); let next=tokens[p]; if(next?.type==='id'&&next.start===t.end){p++;x=node('get',x,next.v);} }
    else if(t.type==='sym'&&t.v==='('){x=parse();need(')');}
    else if(t.type==='sym'&&t.v==='['){if(take(']'))x=node('array',null); else {x=node('array',parse());need(']');}}
    else if(t.type==='sym'&&t.v==='{'){let fields=[]; if(!take('}')) {do {let k=tokens[p++];if(!k||!['id','str'].includes(k.type))throw Error('expected key');need(':'); fields.push([k.v,parse(0,true)]);} while(take(','));need('}');} x=node('object',fields);}
    else if(t.type==='num'||t.type==='str')x=node('lit',t.v);
    else if(t.type==='var')x=node('var',t.v);
    else if(t.type==='id') {if(['and','or'].includes(t.v))throw Error('unexpected operator'); if(['true','false','null'].includes(t.v))x=node('lit',t.v==='true'?true:t.v==='false'?false:null); else if(take('(')){let arg=parse();need(')');x=node('call',t.v,arg);} else x=node('call',t.v,null); if(x.type==='call'&&!['map','select','length','keys','sort','unique','add','sort_by','group_by'].includes(t.v))throw Error('unknown function '+t.v);}
    else throw Error('invalid expression');
    while(true) {if(peek()==='['){p++;if(take(']'))x=node('iter',x);else {let k=parse();need(']');x=node('getexpr',x,k);}}
      else if(peek()==='.') {let dot=tokens[p++], k=tokens[p++]; if(!k||k.type!=='id'||k.start!==dot.end)throw Error('invalid property'); x=node('get',x,k.v);}
      else break; } return x;
  }
  const ast=parse();if(p!==tokens.length)throw Error('unexpected token');
  const truth=x=>x!==false&&x!==null; const cmp=(a,b)=>{if(typeof a==='string'&&typeof b==='string'){let x=Array.from(a,c=>c.codePointAt(0)),y=Array.from(b,c=>c.codePointAt(0));for(let i=0;i<Math.min(x.length,y.length);i++)if(x[i]!==y[i])return x[i]-y[i];return x.length-y.length;}return a<b?-1:a>b?1:0};
  function ev(n,input){let [a,b,c]=n.a; switch(n.type){case'id':return[input];case'lit':return[a];case'var':if(!Object.hasOwn(vars,a))throw Error('unknown variable');return[vars[a]];case'neg':return ev(a,input).map(x=>-x);case'get':return ev(a,input).map(x=>{if(x==null)return null;if(Array.isArray(x)&&typeof b==='number'){let i=b<0?x.length+b:b;return x[i]??null;}return Object.hasOwn(Object(x),b)?x[b]:null});case'getexpr':return ev(a,input).flatMap(x=>ev(b,input).map(k=>{if(x==null)return null;if(Array.isArray(x)&&typeof k==='number'&&Number.isInteger(k)){let i=k<0?x.length+k:k;return x[i]??null;}return Object.hasOwn(Object(x),k)?x[k]:null}));case'iter':return ev(a,input).flatMap(x=>Array.isArray(x)?x:Object.values(x));case'array':return[a?ev(a,input):[]];case'object':{let o={};for(let [k,v] of a){let r=ev(v,input);if(!r.length)return [];Object.defineProperty(o,k,{value:r[0],enumerable:true,writable:true,configurable:true});}return[o];}
    case'bin': {if(a==='|')return ev(b,input).flatMap(x=>ev(c,x));if(a===',')return [...ev(b,input),...ev(c,input)];if(a==='//'){let l=ev(b,input).filter(truth);return l.length?l:ev(c,input);}if(a==='and'||a==='or')return ev(b,input).flatMap(x=>a==='and'&&!truth(x)?[false]:a==='or'&&truth(x)?[true]:ev(c,input).map(y=>truth(y)));
      let l=ev(b,input),r=ev(c,input),out=[];for(let y of r)for(let x of l){let z;switch(a){case'+':z=x===null?y:y===null?x:Array.isArray(x)&&Array.isArray(y)?x.concat(y):x+y;break;case'-':z=x-y;break;case'*':z=x*y;break;case'/':if(y===0)throw Error('division by zero');z=x/y;break;case'==':z=JSON.stringify(x)===JSON.stringify(y);break;case'!=':z=JSON.stringify(x)!==JSON.stringify(y);break;case'<':z=cmp(x,y)<0;break;case'>':z=cmp(x,y)>0;break;case'<=':z=cmp(x,y)<=0;break;case'>=':z=cmp(x,y)>=0;break;}out.push(z);}return out;}
    case'call':switch(a){case'map':return[input.flatMap(x=>ev(b,x))];case'select':return ev(b,input).filter(truth).map(()=>input);case'length':return[typeof input==='string'?Array.from(input).length:Array.isArray(input)?input.length:Object.keys(input).length];case'keys':return[Object.keys(input).sort(cmp)];case'sort':return[[...input].sort(cmp)];case'unique':{let sorted=[...input].sort(cmp);return[sorted.filter((x,i)=>i===0||cmp(x,sorted[i-1])!==0)];}case'add':return[input.reduce((x,y)=>x+y)];case'sort_by':case'group_by':{let sorted=input.map((x,i)=>({x,i,k:ev(b,x)[0]})).sort((x,y)=>cmp(x.k,y.k)||x.i-y.i);if(a==='sort_by')return[sorted.map(v=>v.x)];let groups=[];for(let v of sorted){if(!groups.length||cmp(v.k,groups[groups.length-1].k)!==0)groups.push({k:v.k,values:[]});groups[groups.length-1].values.push(v.x);}return[groups.map(g=>g.values)];} default:throw Error('unknown function '+a);}
  }}
  function inputs(text){let values=[],i=0;while(i<text.length){while(i<text.length&&/[ \t\r\n]/.test(text[i]))i++;if(i>=text.length)break;let start=i, ch=text[i];if(ch==='{'||ch==='['){let stack=[],str=false,esc=false;for(;i<text.length;i++){let c=text[i];if(str){if(esc)esc=false;else if(c==='\\')esc=true;else if(c==='"')str=false;}else if(c==='"')str=true;else if(c==='{'||c==='[')stack.push(c);else if(c==='}'||c===']'){stack.pop();if(!stack.length){i++;break;}}}}else if(ch==='"'){i++;let esc=false;for(;i<text.length;i++){let c=text[i];if(esc)esc=false;else if(c==='\\')esc=true;else if(c==='"'){i++;break;}}}else{while(i<text.length&&!/[ \t\r\n]/.test(text[i]))i++;}values.push(JSON.parse(text.slice(start,i)));}return values;}
  let ins=nul?[null]:inputs(fs.readFileSync(0,'utf8'));if(slurp&&!nul)ins=[ins];let results=[];for(let x of ins)results.push(...ev(ast,x));for(let x of results)process.stdout.write((raw&&typeof x==='string'?x:JSON.stringify(x,null,compact?0:2))+'\n');if(exitStatus)process.exitCode=results.length?(truth(results.at(-1))?0:1):4;
} catch(e) {console.error('jq: '+e.message);process.exitCode=2;}
