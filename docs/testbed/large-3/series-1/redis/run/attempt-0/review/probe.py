import socket,subprocess,tempfile,time,json
from pathlib import Path
out=Path('/Users/kyle/Code/agrestic/docs/testbed/large-3/series-1/redis/run/attempt-0/review')
class C:
 def __init__(self,p): self.s=socket.create_connection(('127.0.0.1',p)); self.f=self.s.makefile('rb')
 def cmd(self,*a):
  a=[x if isinstance(x,bytes) else str(x).encode() for x in a];self.s.sendall(b'*'+str(len(a)).encode()+b'\r\n'+b''.join(b'$'+str(len(x)).encode()+b'\r\n'+x+b'\r\n' for x in a));return self.read()
 def read(self):
  l=self.f.readline();t=l[:1];v=l[1:-2]
  if t==b'*':return None if int(v)==-1 else [self.read() for _ in range(int(v))]
  if t==b'$':
   n=int(v)
   if n==-1:return None
   b=self.f.read(n);self.f.read(2);return {'bulk':b.hex()}
  return l.decode().strip()
def run(kind,port):
 d=tempfile.mkdtemp(prefix='review-redis-');cmd=['node','/Users/kyle/Code/agrestic/docs/testbed/large-3/series-1/redis/run/attempt-0/check/attempt-0/candidate/index.mjs','--port',str(port),'--dir',d] if kind=='candidate' else ['/tmp/redis-7.2.6/src/redis-server','--port',str(port),'--bind','127.0.0.1','--dir',d,'--save','']
 p=subprocess.Popen(cmd,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(.25);a=C(port);b=C(port);r={}
 try:
  r['repeat_watch']=[a.cmd('SET','w','0'),a.cmd('WATCH','w'),b.cmd('SET','w','1'),a.cmd('WATCH','w'),a.cmd('MULTI'),a.cmd('GET','w'),a.cmd('EXEC')]
  r['queued_unwatch']=[a.cmd('WATCH','w'),a.cmd('MULTI'),a.cmd('UNWATCH'),b.cmd('SET','w','2'),a.cmd('GET','w'),a.cmd('EXEC')]
  r['binary']=[a.cmd('MSET',b'\xff\0\r\n',b'\0\xff',b'\xfe',b'9'),a.cmd('MGET',b'\xff\0\r\n',b'\xfe'),a.cmd('INCR',b'\xfe')]
  r['runtime_errors']=[a.cmd('MULTI'),a.cmd('LPUSH','list','a','b'),a.cmd('GET','list'),a.cmd('INCR','counter'),a.cmd('LRANGE','list',0,-1),a.cmd('EXEC')]
  r['aggregate_expiry']=[a.cmd('HSET','h','f','v'),a.cmd('PEXPIRE','h',20)];time.sleep(.05);r['aggregate_expiry'] += [a.cmd('HGETALL','h'),a.cmd('TYPE','h'),a.cmd('HSET','h','f','v'),a.cmd('PTTL','h')]
  r['watch_expiry']=[a.cmd('SET','e','v','PX',20),a.cmd('WATCH','e')];time.sleep(.05);r['watch_expiry'] +=[a.cmd('MULTI'),a.cmd('GET','e'),a.cmd('EXEC')]
  r['integer_edges']=[]
  for v in ['-9223372036854775808','9223372036854775807','01','-0','+1','9223372036854775808']:
   r['integer_edges'].append([v,a.cmd('SET','n',v),a.cmd('INCR','n'),a.cmd('GET','n')])
  r['durable_setup']=[a.cmd('SADD','s',b'\xff',b'\xfe'),a.cmd('RPUSH','l',b'\0',b'\r\n'),a.cmd('SET','expire','v','PX',80),a.cmd('SAVE')]
  a.s.close();b.s.close();p.terminate();p.wait();time.sleep(.1);p=subprocess.Popen(cmd,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(.2);a=C(port)
  r['durable_reload']=[a.cmd('SCARD','s'),a.cmd('LRANGE','l',0,-1),a.cmd('HGET','h','f'),a.cmd('GET','expire')]
 finally:p.terminate();p.wait()
 return r
r={k:run(k,p) for k,p in [('original',16391),('candidate',16392)]};(out/'differential.json').write_text(json.dumps(r,indent=2));print(json.dumps({k:[r['original'][k],r['candidate'][k]] for k in r['original'] if r['original'][k]!=r['candidate'][k]},indent=2))
