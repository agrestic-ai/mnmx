import json, os, sys, tempfile
from pathlib import Path
from independent_source import run_command, matches, CONTROL_FLAGS
cases=json.loads(Path(__file__).with_name('independent-cases.json').read_text())
rows=[]
env={**os.environ,'RIPGREP_CONFIG_PATH':'','LC_ALL':'C.UTF-8'}
for spec in cases:
    try:
        with tempfile.TemporaryDirectory(prefix='rg-context-v2-') as temp:
            cwd=Path(temp)
            for name,content in spec['files'].items():
                file=cwd/name;file.parent.mkdir(parents=True,exist_ok=True);file.write_bytes(content.encode())
            argv=[env['RG_ORIGINAL']] if env.get('RG_ORIGINAL') else ['node',str(Path(sys.argv[1]).resolve()/'index.mjs')]
            observed=run_command(argv+CONTROL_FLAGS+spec['args'],env,cwd=cwd,tty=spec['tty'],stdin=spec['stdin'])
            rows.append({**spec,'status':'pass' if matches(observed,spec['expected']) else 'fail','details':observed})
    except Exception as error:
        rows.append({**spec,'status':'infrastructure','details':repr(error)})
print(json.dumps(rows,ensure_ascii=False,indent=2))
