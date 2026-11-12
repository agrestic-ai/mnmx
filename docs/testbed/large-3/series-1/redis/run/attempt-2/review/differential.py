import socket,subprocess,tempfile,time,json,pathlib
out=pathlib.Path(__file__).parent
candidate='/Users/kyle/Code/agrestic/docs/testbed/large-3/series-1/redis/run/attempt-2/check/attempt-0/candidate/index.mjs'
ps=[]; evidence=[]
def conn(p): return socket.create_connection(('127.0.0.1',p)).makefile('rwb',buffering=0)
def read(f):
 t=f.read(1); s=f.readline()[:-2]
 if t in (b'+',b'-'):return [t.decode(),s.decode()]
 if t==b':':return ['int',int(s)]
 if t==b'$':
  n=int(s)
  if n<0:return ['bulk',None]
  x=f.read(n);f.read(2);return ['bulk',x.hex()]
 if t==b'*':return ['array',None if int(s)<0 else [read(f) for _ in range(int(s))]]
 raise Exception((t,s))
def call(f,*args):
 a=[x if isinstance(x,bytes) else str(x).encode() for x in args];f.write(b'*%d\r\n'%len(a)+b''.join(b'$%d\r\n'%len(x)+x+b'\r\n' for x in a));return read(f)
try:
 for script,p in [(candidate,16481),('/tmp/redis-original-adapter/index.mjs',16482)]:
  ps.append(subprocess.Popen(['node',script,'--port',str(p),'--dir',tempfile.mkdtemp()],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL))
 time.sleep(.5)
 a,b=conn(16481),conn(16482);a2,b2=conn(16481),conn(16482)
 def check(args,fs=None):
  fs=fs or (a,b);r=[call(f,*args) for f in fs];evidence.append({'command':[x.hex() if isinstance(x,bytes) else x for x in args],'candidate':r[0],'redis726':r[1],'equal':r[0]==r[1]});return r
 check(['RPUSH','l','a','b','c','d'])
 for x in ['0','-0','00','01','+1',' 1','1.0','9223372036854775807','-9223372036854775808','9223372036854775808','-9223372036854775809','1\x00']:
  for y in ['-1','0','-9223372036854775808','9223372036854775807']:check(['LRANGE','l',x,y])
 for seq in [[['WATCH','w'],['SET','w','v','external'],['WATCH','w'],['MULTI'],['GET','w'],['EXEC']], [['WATCH','u'],['MULTI'],['UNWATCH'],['SET','u','v','external'],['GET','u'],['EXEC']]]:
  for cmd in seq:
   if cmd[-1]=='external':check(cmd[:-1],(a2,b2))
   else:check(cmd)
 for cmd in [['MSET','x','1','y','2'],['INCR','x'],['HSET','h','a','b','c','d'],['HDEL','h','a','a'],['HGET','h','c'],['SADD','s','a','a','b'],['SREM','s','a','a'],['SCARD','s'],['GET','l'],['LRANGE','l',0,-1],['SET','big','v'],['PEXPIRE','big','9007199254740992'],['PTTL','big'],['SET','bigpx','v','PX','9007199254740992'],['GET','bigpx']]:check(cmd)
 (out/'evidence.json').write_text(json.dumps(evidence,indent=2))
 print(json.dumps({'checks':len(evidence),'mismatches':[x for x in evidence if not x['equal']]},indent=2))
finally:
 for p in ps:p.terminate()
 for p in ps:p.wait()
