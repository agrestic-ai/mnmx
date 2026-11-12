import subprocess,tempfile,pathlib,json
out=pathlib.Path('/Users/kyle/Code/agrestic/docs/testbed/large-3/series-1/ripgrep/run/attempt-2/review')
c='/Users/kyle/Code/agrestic/docs/testbed/large-3/series-1/ripgrep/run/attempt-2/check/attempt-0/candidate/index.mjs'
r='/tmp/ripgrep-14.1.1/target/release/rg'
d=pathlib.Path(tempfile.mkdtemp(prefix='rg-review2-')); (d/'a').write_text('a\nb\nc\n-\n]\né\né\ń\n中\n١\n_\n \n!\nab\naa\nfoo\n'); (d/'b').write_text('before\nfoo\nafter\nend\n');(d/'sub').mkdir();(d/'sub'/'x').write_text('foo\n');(d/'sub'/'y').write_text('foo\n');(d/'sub'/'.ignore').write_text('x\n')
results=[]
def run(args):
 args=['--sort','path']+args
 def invoke(cmd):
  p=subprocess.run(cmd+args,cwd=d,input=b'',capture_output=True);return dict(code=p.returncode,stdout=p.stdout.decode('utf8'),stderr=p.stderr.decode('utf8'))
 a,b=invoke([r]),invoke(['node',c]);results.append(dict(args=args,expected=a,observed=b,equal=a['code']==b['code'] and a['stdout']==b['stdout'] and bool(a['stderr'])==bool(b['stderr'])))
for p in [r'[\w]',r'[\W]',r'[^\W]',r'[\D]',r'[^\S]',r'[a\W]',r'[a-z\W]',r'[]a]',r'[-a]',r'[a-]',r'[a&&b]',r'[a-z&&[^b]]',r'[a-z--b]',r'[[ab]c]',r'[[:alpha:]]',r'[[:^alpha:]]',r'[\p{Greek}]',r'\b',r'\B',r'\b́',r'e\b',r'\p{L}']:
 run(['-n',p,'a'])
for p in ['e','́','é','中','_', 'foo']:
 run(['-wn',p,'a'])
for flags in [['-on','-C','1'],['-on','-A','1'],['-ovn','-C','1'],['-n','-C','1']]:run(flags+['foo','a','b'])
run(['--sort','path','foo','.']);run(['--sort','path','--hidden','foo','.'])
(out/'evidence.json').write_text(json.dumps(dict(fixture=str(d),results=results),ensure_ascii=False,indent=2))
for i,x in enumerate(results):
 if not x['equal']:print(i,json.dumps(x,ensure_ascii=False))
