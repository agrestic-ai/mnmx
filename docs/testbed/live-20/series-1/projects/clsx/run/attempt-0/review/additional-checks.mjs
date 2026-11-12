import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
const api=await import(pathToFileURL(process.argv[2]+'/index.js'));
const checks=[];
const f=api.clsx;assert.equal(f([[' x ',0,[-2]],{a:[],b:0,c:{}}],()=>1),' x  -2 a c');checks.push('nested whitespace, negative number and truthy object values');const v=Object.freeze([Object.freeze({x:true,y:false}),Object.freeze(['z'])]);assert.equal(f(v,v),'x z x z');checks.push('frozen repeated containers retain duplicates without mutation');
console.log(JSON.stringify({status:'pass',checks},null,2));
