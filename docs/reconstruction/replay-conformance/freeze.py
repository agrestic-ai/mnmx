"""Archive a completed independent builder, never repair it."""
from pathlib import Path
import hashlib, json, shutil, sys, tarfile
cycle = Path(sys.argv[1]).resolve()
state = json.loads((cycle / 'original-state.json').read_text())
source = Path(state['candidate'])
bundle = Path(state['bundle'])
manifest = json.loads((cycle / 'input-manifest.json').read_text())
changed = [f for f, digest in manifest.items() if hashlib.sha256((bundle / f).read_bytes()).hexdigest() != digest]
if changed:
    raise SystemExit(f'Bundle changed: {changed}')
if not (source / 'BUILDER-REPORT.md').is_file():
    raise SystemExit('No completion report; cannot freeze')
archive = cycle / 'reconstruction.tar.gz'
if archive.exists():
    raise SystemExit('Archive already frozen; will not replace')
excluded = {'node_modules', 'dist', '.git', '.npm-cache', '.cache', '.aws', '.codex'}
files = [p for p in sorted(source.rglob('*')) if p.is_file() and not excluded.intersection(p.relative_to(source).parts)]
identity = {str(p.relative_to(source)): hashlib.sha256(p.read_bytes()).hexdigest() for p in files}
with tarfile.open(archive, 'w:gz') as tar:
    for p in files:
        tar.add(p, arcname=str(p.relative_to(source)))
shutil.copy2(source / 'BUILDER-REPORT.md', cycle / 'builder-report.md')
(cycle / 'reconstruction-manifest.json').write_text(json.dumps(identity, indent=2) + '\n')
(cycle / 'artifact-identity.json').write_text(json.dumps({'archive_sha256': hashlib.sha256(archive.read_bytes()).hexdigest(), 'source_files': len(identity), 'bundle_changes': changed}, indent=2) + '\n')
print(archive)
