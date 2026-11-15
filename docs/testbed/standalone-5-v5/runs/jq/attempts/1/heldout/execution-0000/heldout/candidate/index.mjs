#!/usr/bin/env node
import fs from 'node:fs';
const args=process.argv.slice(2), opts={}; let filter, vars=Object.create(null);
try {
 for(let i=0;i<args.length;i++) { let a=args[i]; if(a==='--arg'||a==='--argjson'){if(i+2>=args.length)throw Error('missing argument'); let name=args[++i],v=args[++i]; vars[name]=a==='--arg'?v:JSON.parse(v);}
 else if(/^-[csrne]+$/.test(a)){for(const c of a.slice(1))opts[c]=true;}
 else if(filter===undefined) filter=a; else throw Error('unexpected argument'); }
 if(filter===undefined) throw Error('missing filter');
 const tokens=[]; let pos=0;
 while(pos<filter.length){if(/\s/.test(filter[pos])){pos++;continue;} let start=pos, s=filter.slice(pos), m;
 if(s[0]==='"'){let j=pos+1,esc=false;for(;j<filter.length;j++){let c=filter[j];if(!esc&&c==='"')break;if(!esc&&c==='\\')esc=true;else esc=false;}if(j===filter.length)throw Error('unterminated string');let raw=filter.slice(pos,j+1);tokens.push({t:'literal',v:JSON.parse(raw),start,end:j+1});pos=j+1;continue;}
 if((m=s.match(/^(?:\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)/))){pos+=m[0].length;tokens.push({t:'literal',v:Number(m[0]),start,end:pos});continue;}
 if((m=s.match(/^\$[A-Za-z_][A-Za-z0-9_]*/))){pos+=m[0].length;tokens.push({t:'var',v:m[0].slice(1),start,end:pos});continue;}
 if((m=s.match(/^[A-Za-z_][A-Za-z0-9_]*/))){pos+=m[0].length;tokens.push({t:'id',v:m[0],start,end:pos});continue;}
 let op=['//','==','!=','>=','<='].find(x=>s.startsWith(x))||s[0]; if(!'.,|()[]{}:+-*/<>'.includes(op)&&!['//','==','!=','>=','<='].includes(op))throw Error('invalid token');pos+=op.length;tokens.push({t:op,v:op,start,end:pos});
 }
 let p=0, peek=()=>tokens[p], take=()=>tokens[p++], is=x=>peek()?.t===x||peek()?.t==='id'&&peek().v===x, need=x=>{if(!is(x))throw Error('expected '+x);return take();};
 const node=(type,...a)=>({type,a});
 function parse(min=0,stopComma=false){let t=take();if(!t)throw Error('expected expression');let left;
 if(t.t==='literal')left=node('const',t.v);else if(t.t==='var')left=node('var',t.v);else if(t.t==='-')left=node('neg',parse(8));
 else if(t.t==='.') {left=node('identity'); if(peek()?.t==='id'&&peek().start===t.end)left=node('access',left,take().v);}
 else if(t.t==='('){left=node('group',parse(0));need(')');}
 else if(t.t==='['){if(is(']')){take();left=node('array',null);}else{let e=parse(0);need(']');left=node('array',e);}}
 else if(t.t==='{'){let fields=[];if(!is('}'))while(true){let k=take();if(!k||!(k.t==='id'||k.t==='literal'&&typeof k.v==='string'))throw Error('invalid object key');need(':');fields.push([k.v,parse(0,true)]);if(!is(','))break;take();}need('}');left=node('object',fields);}
 else if(t.t==='id'){if(['true','false','null'].includes(t.v))left=node('const',t.v==='null'?null:t.v==='true');else if(['map','select','sort_by','group_by'].includes(t.v)){need('(');let e=parse(0);need(')');left=node('call',t.v,e);}else if(['length','keys','sort','unique','add'].includes(t.v))left=node('call',t.v,null);else throw Error('unknown filter '+t.v);}
 else throw Error('invalid expression');
 while(true){let q=peek();if(!q)break;
 if(q.t==='.'&&q.start!==undefined){take();let k=take();if(!k||k.t!=='id'||k.start!==q.end)throw Error('invalid property');left=node('access',left,k.v);continue;}
 if(q.t==='['){take();if(is(']')){take();left=node('iter',left);continue;}let neg=false;if(is('-')){take();neg=true;}let k=take();if(!k||k.t!=='literal'||!(typeof k.v==='string'||Number.isInteger(k.v))||neg&&typeof k.v!=='number')throw Error('invalid index');need(']');left=node('access',left,neg?-k.v:k.v);continue;}
 let op=q.t==='id'?q.v:q.t, precedences={'|':1,',':2,'//':3,'or':4,'and':5,'==':6,'!=':6,'>':6,'>=':6,'<':6,'<=':6,'+':7,'-':7,'*':8,'/':8}, prec=Object.hasOwn(precedences,op)?precedences[op]:0;if(!prec||prec<=min||(stopComma&&op===','))break;take();let right=parse(prec,stopComma);if(prec===6&&left.type==='binary'&&['==','!=','>','>=','<','<='].includes(left.a[0]))throw Error('chained comparison');left=node('binary',op,left,right);
 }return left;}
 let ast=parse();if(p!==tokens.length)throw Error('unexpected token');
 const truth=x=>x!==false&&x!==null;
 function cmp(a,b){if(typeof a==='string'&&typeof b==='string'){let x=Array.from(a,c=>c.codePointAt(0)),y=Array.from(b,c=>c.codePointAt(0));for(let i=0;i<Math.min(x.length,y.length);i++)if(x[i]!==y[i])return x[i]-y[i];return x.length-y.length;}return a<b?-1:a>b?1:0;}
 function equal(a,b){if(a===b)return true;if(a===null||b===null||typeof a!==typeof b)return false;if(Array.isArray(a)&&Array.isArray(b))return a.length===b.length&&a.every((v,i)=>equal(v,b[i]));if(typeof a==='object'&&!Array.isArray(a)&&!Array.isArray(b)){let ka=Object.keys(a),kb=Object.keys(b);return ka.length===kb.length&&ka.every(k=>Object.hasOwn(b,k)&&equal(a[k],b[k]));}return false;}
 function evaluate(n,input){let [a,b,c]=n.a;switch(n.type){
 case 'group':return evaluate(a,input);case 'const':return [a];case 'identity':return [input];case 'var':if(!Object.hasOwn(vars,a))throw Error('undefined variable');return [vars[a]];
 case 'access':return evaluate(a,input).map(v=>{if(v==null)return null;if(typeof b==='number'&&Array.isArray(v)){let i=b<0?v.length+b:b;return i>=0&&i<v.length?v[i]:null;}if(typeof b==='string'&&typeof v==='object'&&!Array.isArray(v))return Object.hasOwn(v,b)?v[b]:null;throw Error('invalid access');});
 case 'iter':return evaluate(a,input).flatMap(v=>Array.isArray(v)?v:v&&typeof v==='object'?Object.values(v):(()=>{throw Error('cannot iterate')})());
 case 'neg':return evaluate(a,input).map(v=>{if(typeof v!=='number')throw Error('invalid negation');return -v;});
 case 'array':return [a?evaluate(a,input):[]];case 'object':{let o={};for(let [k,v] of a){let r=evaluate(v,input);if(!r.length)return [];Object.defineProperty(o,k,{value:r[0],enumerable:true,writable:true,configurable:true});}return [o];}
 case 'binary':{if(a==='|')return evaluate(b,input).flatMap(x=>evaluate(c,x));if(a===',')return [...evaluate(b,input),...evaluate(c,input)];if(a==='//'){let l=evaluate(b,input).filter(truth);return l.length?l:evaluate(c,input);}if(a==='and'||a==='or')return evaluate(b,input).flatMap(x=>a==='and'&&!truth(x)?[false]:a==='or'&&truth(x)?[true]:evaluate(c,input).map(truth));let l=evaluate(b,input),r=evaluate(c,input),out=[];for(let y of r)for(let x of l){let z;switch(a){case '==':z=equal(x,y);break;case '!=':z=!equal(x,y);break;case '>':z=cmp(x,y)>0;break;case '>=':z=cmp(x,y)>=0;break;case '<':z=cmp(x,y)<0;break;case '<=':z=cmp(x,y)<=0;break;case '+':if(x===null)z=y;else if(y===null)z=x;else if(Array.isArray(x)&&Array.isArray(y))z=x.concat(y);else if(typeof x===typeof y&&(typeof x==='number'||typeof x==='string'))z=x+y;else throw Error('invalid addition');break;case '-':case '*':case '/':if(typeof x!=='number'||typeof y!=='number'||a==='/'&&y===0)throw Error('invalid arithmetic');z=a==='-'?x-y:a==='*'?x*y:x/y;break;}out.push(z);}return out;}
 case 'call':{if(a==='select')return evaluate(b,input).filter(truth).map(()=>input);if(a==='map'){if(!Array.isArray(input))throw Error('expected array');return [input.flatMap(x=>evaluate(b,x))];}if(a==='length'){if(typeof input==='string')return [Array.from(input).length];if(Array.isArray(input))return [input.length];if(input&&typeof input==='object')return [Object.keys(input).length];if(input===null)return [0];if(typeof input==='number')return [Math.abs(input)];throw Error('invalid length');}if(a==='keys'){if(!input||typeof input!=='object')throw Error('invalid keys');return [Object.keys(input).sort(cmp)];}if(a==='add'){if(!Array.isArray(input))throw Error('invalid add');return [input.length?input.reduce((x,y)=>x+y):null];}if(!Array.isArray(input))throw Error('expected array');if(a==='sort')return [[...input].sort(cmp)];if(a==='unique'){let sorted=[...input].sort(cmp);return [sorted.filter((v,i)=>i===0||!equal(v,sorted[i-1]))];}let decorated=input.map((v,i)=>({v,i,k:evaluate(b,v)[0]})).sort((x,y)=>cmp(x.k,y.k)||x.i-y.i);if(a==='sort_by')return [decorated.map(x=>x.v)];let groups=[];for(let x of decorated){let last=groups.at(-1);if(!last||!equal(last.k,x.k))groups.push({k:x.k,values:[x.v]});else last.values.push(x.v);}return [groups.map(x=>x.values)];}
 }}
 function inputs(s){let results=[],i=0;while(i<s.length){while(i<s.length&&/[ \t\r\n]/.test(s[i]))i++;if(i===s.length)break;let start=i,ch=s[i];if(ch==='{'||ch==='['){let stack=[],str=false,esc=false;for(;i<s.length;i++){let c=s[i];if(str){if(!esc&&c==='"')str=false;if(!esc&&c==='\\')esc=true;else esc=false;}else if(c==='"')str=true;else if(c==='{'||c==='[')stack.push(c);else if(c==='}'||c===']'){stack.pop();if(!stack.length){i++;break;}}} }else if(ch==='"'){i++;let esc=false;for(;i<s.length;i++){let c=s[i];if(!esc&&c==='"'){i++;break;}if(!esc&&c==='\\')esc=true;else esc=false;}}else{while(i<s.length&&!/[ \t\r\n]/.test(s[i]))i++;}results.push(JSON.parse(s.slice(start,i)));}return results;}
 let data=opts.n?[null]:inputs(fs.readFileSync(0,'utf8'));if(opts.s&&!opts.n)data=[data];let any=false,last;for(let v of data)for(let x of evaluate(ast,v)){any=true;last=x;let output=opts.r&&typeof x==='string'?x:JSON.stringify(x,null,opts.c?0:2);process.stdout.write(output+'\n');}if(opts.e)process.exitCode=!any?4:truth(last)?0:1;
} catch(e){console.error('jq: '+e.message);process.exitCode=2;}
