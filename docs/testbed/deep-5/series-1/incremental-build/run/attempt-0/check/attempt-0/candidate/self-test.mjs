import assert from 'node:assert/strict';
import {createBuilder} from './index.mjs';
let calls=[]; let fail=false; const nodes=[{id:'a',source:'a',deps:['b','b']},{id:'b',source:'b'}];
const b=createBuilder({nodes,compile:async ({id,source,dependencies})=>{calls.push(id); if(fail && id==='a') throw failure; dependencies.reverse(); return source==='B'?'b':source;}}); const failure=new Error('compile'); nodes[0].deps.push('missing');
assert.deepEqual(await b.build(['a']),{outputs:{a:'a'},built:['b','a'],reused:[]}); assert.deepEqual((await b.build(['a'])).reused,['b','a']);
b.update('b',{source:'B'}); assert.deepEqual(await b.build(['a']),{outputs:{a:'a'},built:['b'],reused:['a']});
b.update('b',{source:'new'}); fail=true; await assert.rejects(b.build(['a']), e=>e===failure); assert.deepEqual(b.snapshot(),{a:'a'}); fail=false; assert.deepEqual((await b.build(['a'])).built,['b','a']);
b.update('b',{deps:['missing']}); calls=[]; await assert.rejects(b.build(['a']),{code:'MISSING_NODE'}); assert.deepEqual(calls,[]); b.add({id:'missing',source:'m',deps:['a']}); await assert.rejects(b.build(['a']),{code:'CYCLE'}); assert.deepEqual(calls,[]); b.update('missing',{deps:[]}); await b.build(['a']); assert.deepEqual(await b.build([]),{outputs:{},built:[],reused:[]}); b.dispose(); b.dispose(); await assert.rejects(b.build([]),{code:'DISPOSED'});
