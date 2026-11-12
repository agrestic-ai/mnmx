"""Prepare unchanged-input next replay after preceding classification is settled."""
from pathlib import Path
import tempfile, shutil, hashlib, json, tarfile, subprocess, sys
r=Path.cwd(); n=int(sys.argv[1]); d=r/f'docs/reconstruction/iteration-{n}'; d.mkdir(exist_ok=False)
w=Path(tempfile.mkdtemp(prefix=f'agrestic-replay-{n}-',dir='/private/tmp')); b=w/'bundle'; b.mkdir(); (w/'candidate').mkdir()
m={}
for p in sorted((r/'goals').rglob('*')):
 if p.is_file() and p.name!='goals.test.ts':
  rel=p.relative_to(r); q=b/rel; q.parent.mkdir(parents=True,exist_ok=True); shutil.copy2(p,q); m[str(rel)]=hashlib.sha256(p.read_bytes()).hexdigest()
prior=json.loads((r/f'docs/reconstruction/iteration-{n-1}/input-manifest.json').read_text())
assert m==prior, 'Inputs changed: write an explicit refinement instead'
(d/'input-manifest.json').write_text(json.dumps(m,indent=2)+'\n')
with tarfile.open(d/'goals-bundle.tar.gz','w:gz') as t:t.add(b/'goals',arcname='goals')
files=subprocess.check_output(['git','ls-files','--cached','--others','--exclude-standard'],text=True).splitlines()
with tarfile.open(d/'original-snapshot.tar.gz','w:gz') as t:
 for f in files:
  p=r/f
  if p.is_file() and not any(x in p.parts for x in ['node_modules','dist','.npm-cache','.git','.aws','.codex']) and not f.startswith('docs/reconstruction/') and not f.endswith(('.tar.gz','.pem','.key')):t.add(p,arcname=f)
state={'revision':subprocess.check_output(['git','rev-parse','HEAD'],text=True).strip(),'status':subprocess.check_output(['git','status','--short'],text=True),'snapshot_exclusions':'reconstruction evidence, archives, dependencies, build output, caches, credentials','work':str(w),'bundle':str(b),'candidate':str(w/'candidate')}
(d/'original-state.json').write_text(json.dumps(state,indent=2)+'\n')
(d/'goal-refinements.diff').write_text('')
(d/'goal-refinements.md').write_text(f'# Iteration {n} input rationale\n\nAll goals byte-identical to iteration {n-1}. Confirmed preceding faithfulness gaps are ignored clear requirements, not ambiguity. No additional specification prose or weakened acceptance. Prior cycle paperwork may finish concurrently; its classification is settled before this dispatch.\n\nUser confirmed scope: “Package conformance; report pilot milestones separately”. User overrides prior three-cycle cap; complete independent package pass and unchanged fresh confirmation required.\n')
(d/'builder-questions.md').write_text('# Builder questions\n\nNone at dispatch. Generic tooling hints only.\n')
s=r/'docs/reconstruction/replay-conformance/status.json';s.write_text(json.dumps({'iteration':n,'phase':'prepared','work':str(w),'unchanged_successes':0,'preceding_cycle':'classification settled; complete evidence paperwork ongoing','stop_rule':'No material package gaps plus another fresh unchanged-input complete pass; no arbitrary cycle cap'},indent=2)+'\n')
print(json.dumps(state,indent=2))
