import {test} from 'node:test'; import assert from 'node:assert/strict'; import clsx, {clsx as named} from './index.js';
test('recursive ordered terms and exports', () => { const input = ['a', [false, 2, {b:true,c:0}], 'a']; const copy = structuredClone(input); assert.equal(clsx(input), 'a 2 b a'); assert.deepEqual(input,copy); assert.equal(clsx,named); });
test('falsy, whitespace, numbers, and object keys', () => { assert.equal(clsx(null, undefined, false, true, 0, '', () => {}), ''); assert.equal(clsx(' a ', -3, {x:1,y:false}), ' a  -3 x'); });
