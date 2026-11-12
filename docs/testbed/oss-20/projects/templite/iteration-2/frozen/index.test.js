import {test} from 'node:test';
import assert from 'node:assert/strict';
import render from './index.js';
test('scoped behavior',()=>{
let data={a:[{x:0}],b:false,c:null}; assert.equal(render('hi {{ a.0.x }} {{b}} {{c}} {{missing}} {{a.0.x}}',data),'hi 0 false   0'); assert.equal(render('<{{v}}>\n{a}',{v:'&'}),'<&>\n{a}');
});
