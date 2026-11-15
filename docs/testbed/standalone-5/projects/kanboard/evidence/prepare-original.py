#!/usr/bin/env python3
"""Recreate immutable original service in /tmp; no builder-facing files altered."""
import hashlib,json,os,platform,subprocess,urllib.request
from pathlib import Path
here=Path(__file__).resolve().parent
pin=json.loads((here/'pin.json').read_text())
root=Path(os.environ.get('KANBOARD_REFERENCE_CACHE','/tmp/agrestic-standalone5-kanboard'));root.mkdir(parents=True,exist_ok=True)
archive=here/'kanboard-v1.2.48.tar.gz'
assert hashlib.sha256(archive.read_bytes()).hexdigest()==pin['archiveSha256']
subprocess.run(['tar','-xzf',str(archive),'-C',str(root)],check=True)
assert platform.system()=='Darwin' and platform.machine()=='arm64','Use your installed PHP/FrankenPHP on other architectures and set FRANKENPHP/KANBOARD_ORIGINAL_ROOT; recorded runtime is macOS arm64.'
runtime=root/'frankenphp'
if not runtime.exists():urllib.request.urlretrieve(pin['runtime']['url'],runtime)
assert hashlib.sha256(runtime.read_bytes()).hexdigest()==pin['runtime']['sha256']
runtime.chmod(0o755)
print(json.dumps({'FRANKENPHP':str(runtime),'KANBOARD_ORIGINAL_ROOT':str(root/'kanboard-1.2.48')}))
