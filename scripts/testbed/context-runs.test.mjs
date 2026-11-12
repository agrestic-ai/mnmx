import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,symlinkSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {artifactManifest} from './context-runs.mjs';
test('frozen reconstruction identity includes generated runtime assets and refuses symlinks',t=>{
 const dir=mkdtempSync(join(tmpdir(),'context-artifact-'));t.after(()=>rmSync(dir,{recursive:true,force:true}));
 mkdirSync(join(dir,'dist'));writeFileSync(join(dir,'dist/app.js'),'one');writeFileSync(join(dir,'index.html'),'page');
 const before=artifactManifest(dir);assert.ok(before['dist/app.js']);
 writeFileSync(join(dir,'dist/app.js'),'two');assert.notDeepEqual(artifactManifest(dir),before);
 symlinkSync(join(dir,'index.html'),join(dir,'linked.html'));assert.throws(()=>artifactManifest(dir),/symlink/);
});
