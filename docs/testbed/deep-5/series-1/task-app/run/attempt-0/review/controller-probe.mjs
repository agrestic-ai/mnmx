import assert from 'node:assert/strict';
import {createApp} from '../check/attempt-0/candidate/index.mjs';
const records=new Map([['unrelated','keep']]); const storage={getItem:k=>records.get(k)??null,setItem:(k,v)=>records.set(k,v)};
const a=createApp({storage}); const id=a.add('  α <img>  '); const b=a.add('α <img>');
assert.notEqual(id,b); a.setFilter('active'); a.setAll(true); assert.equal(a.snapshot().visible.length,0); a.undo(); assert.equal(a.snapshot().counts.active,2); assert.equal(a.undo(),false);
a.beginEdit(id); a.updateDraft('changed'); a.cancelEdit(); assert.equal(a.snapshot().tasks[0].title,'α <img>'); a.beginEdit(id); a.updateDraft('  rename  '); a.commitEdit(); a.setAll(false); a.remove('unknown'); a.setFilter('completed'); assert.equal(a.undo(),true); assert.equal(a.snapshot().tasks[0].title,'α <img>'); assert.equal(a.snapshot().filter,'completed');
a.beginEdit(id); a.updateDraft('unsaved'); const fresh=createApp({storage}); assert.equal(fresh.snapshot().editing,null); assert.equal(fresh.snapshot().canUndo,false); assert.equal(records.get('unrelated'),'keep');
const snap=a.snapshot(); snap.tasks[0].title='poison'; snap.counts.active=999; snap.editing.draft='poison'; assert.equal(a.snapshot().tasks[0].title,'α <img>'); assert.equal(a.snapshot().editing.draft,'unsaved');
a.remove(id); assert.equal(a.snapshot().editing,null); a.undo(); const next=a.add('new'); assert.notEqual(next,id); assert.notEqual(next,b);
for(const raw of ['null','{','{"tasks":[{"id":"1","title":" x","completed":false}],"filter":"all"}','{"tasks":[],"filter":"bad"}']){records.set('task-app-v1',raw); const c=createApp({storage}); assert.equal(c.snapshot().counts.total,0); assert.equal(c.snapshot().filter,'all'); c.add('recovered'); assert.equal(createApp({storage}).snapshot().counts.total,1);}
assert.equal(createApp().snapshot().tasks.length,0);
console.log('PASS: independent controller editing/history/noops/filters/bulk/persistence/recovery/detachment/ID probes');
