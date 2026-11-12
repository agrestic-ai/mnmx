import {parse,stringify} from './candidate-copy/index.mjs';
const out=[];
for(const [label,input] of [['DEL key',{'a\x7fb':1}],['DEL value',{a:'a\x7fb'}],['empty key',{'':{x:[]}}],['shared noncyclic',(()=>{let a={x:1};return {a,b:a}})()]]){let text=stringify(input);try{out.push({test:label,input,text,observed:parse(text)})}catch(e){out.push({test:label,input,text,error:{name:e.name,line:e.line,column:e.column}})}}
for(const text of ['a=[1,\n2,]','a={x=[1,\n2]}','a.b=1\n[a]\nc=2','a="\\U00110000"','a=0x10','[a]\n[a]']){try{out.push({test:text,observed:parse(text)})}catch(e){out.push({test:text,error:{name:e.name,line:e.line,column:e.column}})}}
console.log(JSON.stringify(out,null,2));
