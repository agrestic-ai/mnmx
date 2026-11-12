import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
const api=await import(pathToFileURL(process.argv[2]+'/index.js'));
const checks=[];
const f=api.flattie;assert.deepEqual(f({'':{a:1},b:{'':2}},'/'),{a:1,'b/':2});assert.deepEqual(f({'':3}),{'':3});checks.push('clarified empty accumulated prefix and empty leaf key');const a={items:new Array(3)};a.items[1]=null;const out=f(a,':',true);assert.deepEqual(Object.keys(out),['items:0','items:1','items:2']);assert.equal(out['items:1'],null);assert.equal(Object.hasOwn(out,'items:2'),true);assert.deepEqual(f(a),{});checks.push('nested holes and null under both nullish policies');
console.log(JSON.stringify({status:'pass',checks},null,2));
