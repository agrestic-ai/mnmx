import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {resolve,join} from 'node:path';
import {readFile,mkdtemp,rename,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
const cases=JSON.parse(await readFile(new URL('./heldout-cases.json',import.meta.url)));
let m,loadError;try{m=await import(pathToFileURL(join(resolve(process.argv[2]||'.'),'index.mjs')).href)}catch(e){loadError=e}

const x=-31;
const normalize=v=>Array.isArray(v)?v.map(normalize):v&&typeof v==='object'?Object.fromEntries(Object.entries(v).map(([k,x])=>[k,normalize(x)])):v;
const p=s=>normalize(m.parse(s)), s=o=>m.stringify(o);
const bad=t=>assert.throws(()=>p(t),e=>e instanceof SyntaxError&&Number.isInteger(e.line)&&e.line>0&&Number.isInteger(e.column)&&e.column>0);
const tests={
scalars(){assert.deepEqual(p(`# comment\r\na = ${x}\nb = -2.5e+2 # c\nc=true\nd='a#b'`),{a:x,b:-250,c:true,d:'a#b'})},
escape(){assert.deepEqual(p('a="x\\n\\t\\u0041\\U0001F600"\nb=\'x\\n\''),{a:'x\n\tA😀',b:'x\\n'})},
paths(){assert.deepEqual(p('"a.b" . c = 2\n[root.child]\n"" = false\nother.z = "hi"'),{'a.b':{c:2},root:{child:{'':false,other:{z:'hi'}}}})},
arrays(){assert.deepEqual(p('a=[1,\r\n# note\r\n[true,"#"],{},]'),{a:[1,[true,'#'],{}]})},
inline(){assert.deepEqual(p("a={x.y=2,z=[{q='v'},3]}"),{a:{x:{y:2},z:[{q:'v'},3]}})},
conflicts(){for(const t of ['a.x=1\na.x=2','[a.b]\n[a.b]','a.x=1\na.x.y=2','a.b.c=2\na.b=1'])bad(t);assert.deepEqual(p('a.b.c=1\n[a.b]\nd=2\n[a]\nx=3'),{a:{b:{c:1,d:2},x:3}})},
errors(){for(const t of ['a=01','a=9007199254740992','a="\\q"','a=[1','a=true junk','a=1979-01-01','[[a]]','a=0xff','a="unterminated','a={x=1,}','a={x=1,\ny=2}','a=1_000','a=nan','a="\\uD800"'])bad(t);assert.deepEqual(p('ok=0.25e-2'),{ok:0.0025})},
roundtrip(){const a={'a.b':{'':[],empty:{},text:'a\n"\\😀',n:x,yes:true,mix:[1,{q:false},[]]},'-':-1.25};const shared={deep:[true,'v']};a.left=shared;a.right=shared;const before=JSON.stringify(a);assert.deepEqual(p(s(a)),a);assert.equal(JSON.stringify(a),before)},
format(){const a={z:[x,{b:'x#y'}],a:{c:[],d:{}}};const t=s(a);assert.equal(typeof t,'string');assert.deepEqual(p(t),a);assert.equal(s(a),t);assert.equal(s(p(t)),t)},
reject(){for(const a of [null,[],1,'x',new Date(),{a:null},{a:undefined},{a:1n},{a:Infinity},{a:NaN},{a:9007199254740992},{a:()=>{}},{a:Symbol()},{a:new Date()},{a:Array(1)},{a:{b:undefined}},{a:[Symbol()]}])assert.throws(()=>s(a),TypeError);let a={};a.self=a;assert.throws(()=>s(a),TypeError);assert.throws(()=>p(1),TypeError);for(const k of ['__proto__','constructor','prototype']){bad(`"${k}".x=1`);assert.throws(()=>s(JSON.parse(`{"${k}":1}`)),TypeError)}assert.equal({}.x,undefined)}
};

const out=[];
for(const c of cases){try{if(loadError)throw loadError; await tests[c.entryId]();out.push({...c,status:'pass',details:'Independent assertions passed.'})}catch(e){out.push({...c,status:'fail',details:String(e.stack||e)})}}
console.log(JSON.stringify(out,null,2));
