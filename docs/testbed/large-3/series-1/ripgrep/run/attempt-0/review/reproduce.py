import os,tempfile,pathlib,subprocess,json
out=pathlib.Path('/Users/kyle/Code/agrestic/docs/testbed/large-3/series-1/ripgrep/run/attempt-0/review')
candidate='/Users/kyle/Code/agrestic/docs/testbed/large-3/series-1/ripgrep/run/attempt-0/check/attempt-0/candidate/index.mjs'
d=pathlib.Path(tempfile.mkdtemp(prefix='rg-review0-'))
files={'u':'café\ncafe\ná\n٣\n123\n','cr':'cat\r\ndog\r\n','a':'zero\ncat\ntwo\n','b':'cat\nend\n','.ignore':'onlydir/\n','onlydir':'cat\n','sub/c':'cat\n','sub/.ignore':'/ignored\n','sub/ignored':'cat\n','sub/deeper/ignored':'cat\n'}
for p,s in files.items():
 f=d/p;f.parent.mkdir(parents=True,exist_ok=True);f.write_bytes(s.encode())
base=['--color','never','--no-heading','--no-config','--no-ignore-global','--no-ignore-parent','--no-mmap']
cases=[['-n',r'\w+','u'],[r'\d+','u'],['-w','a','u'],['cat','cr'],['-x','cat','cr'],['-n','-C','1','cat','a','b'],['--sort','path','cat','b','a'],['--sort','path','cat','.'],['-g','*.txt','cat','.'],['-o','-v','cat','a'],['-n','-C','1','-o','cat','a'],['-c','-v','cat','a'],['-e','ca','-e','cat','-o','a'],['-w','-o','a|café','u'],['-q','cat','missing','a'],['--files-without-match','zzz','a'],['-i','é','u'],['[[:alpha:]]+','u'],['-n','-A','1','-B','1','cat','a'],['--hidden','--no-ignore','-g','**/ignored','cat','.']]
results=[]
for args in cases:
 rec={'argv':base+args,'cwd':str(d),'fixtures':files,'stdin':''}
 for k,cmd in [('original',['/tmp/ripgrep-14.1.1/target/release/rg']),('candidate',['node',candidate])]:
  p=subprocess.run(cmd+base+args,cwd=d,input=b'',capture_output=True)
  rec[k]={'exit':p.returncode,'stdout':p.stdout.decode(),'stderr':p.stderr.decode()}
 rec['same']=rec['original']==rec['candidate'];results.append(rec)
(out/'evidence.json').write_text(json.dumps(results,ensure_ascii=False,indent=2))
for i,r in enumerate(results):
 if not r['same']: print(i,json.dumps({k:r[k] for k in ['argv','original','candidate']},ensure_ascii=False))
