import {upstream} from './visible-support/upstream.mjs';
import {run,eq,norm,assert,sleep} from './shared.mjs';import {execFile} from 'node:child_process';import {promisify} from 'node:util';
const cases=[
['v-upstream-tcl-five','wire',async({port})=>{await upstream(port)}],
['v-wire-fragment','wire',async({c})=>{let b=Buffer.from([0,13,10,255]);assert.deepEqual(await c.fragment(['ECHO',b]),b);assert.deepEqual(norm(await c.pipeline([['PING'],['PING','hey'],['ECHO','last']])),['PONG','hey','last'])}],
['v-wire-cli','wire',async({port})=>{let r=await promisify(execFile)(process.env.REDIS_CLI||'/tmp/redis-7.2.6/src/redis-cli',['-h','127.0.0.1','-p',String(port),'--raw','PING'],{timeout:3000});assert.equal(r.stdout,'PONG\n')}],
['v-strings-batch','strings',async({c})=>{await eq(c,['MSET','a','x','b',''], 'OK');await eq(c,['MGET','a','b','absent'],['x','',null]);await eq(c,['SET','a','y','NX'],null);await eq(c,['SET','a','y','XX'],'OK')}],
['v-strings-incr','strings',async({c})=>{await eq(c,['INCR','n'],1);await eq(c,['SET','n','oops'],'OK');await eq(c,['INCR','n'],{error:'ERR value is not an integer or out of range'});await eq(c,['GET','n'],'oops')}],
['v-keys-count','keys',async({c})=>{await c.cmd('SET','a','1');await eq(c,['EXISTS','a','a','z'],2);await eq(c,['DEL','a','a','z'],1);await eq(c,['TYPE','a'],'none')}],
['v-keys-errors','keys',async({c})=>{await c.cmd('LPUSH','l','a');await eq(c,['GET','l'],{error:'WRONGTYPE Operation against a key holding the wrong kind of value'});await eq(c,['GET'],{error:"ERR wrong number of arguments for 'get' command"});await eq(c,['TYPE','l'],'list')}],
['v-hash-overwrite','hashes',async({c})=>{await eq(c,['HSET','h','a','1','b','2'],2);await eq(c,['HSET','h','a','3'],0);await eq(c,['HGET','h','a'],'3');assert.deepEqual(Object.fromEntries(chunk(norm(await c.cmd('HGETALL','h')))),{a:'3',b:'2'})}],
['v-hash-delete','hashes',async({c})=>{await c.cmd('HSET','h','f','x');await eq(c,['HDEL','h','f','f'],1);await eq(c,['HGET','h','f'],null);await eq(c,['TYPE','h'],'none');await eq(c,['HGETALL','h'],[])}],
['v-list-order','lists',async({c})=>{await eq(c,['LPUSH','l','a','b','c'],3);await eq(c,['RPUSH','l','d'],4);await eq(c,['LRANGE','l',0,-1],['c','b','a','d']);await eq(c,['LRANGE','l',1,2],['b','a'])}],
['v-list-pop','lists',async({c})=>{await c.cmd('RPUSH','l','x','y');await eq(c,['LPOP','l'],'x');await eq(c,['RPOP','l'],'y');await eq(c,['LPOP','l'],null);await eq(c,['TYPE','l'],'none')}],
['v-set-members','sets',async({c})=>{await eq(c,['SADD','s','a','b','a'],2);await eq(c,['SCARD','s'],2);assert.deepEqual(norm(await c.cmd('SMEMBERS','s')).sort(),['a','b'])}],
['v-set-removal','sets',async({c})=>{await c.cmd('SADD','s','x');await eq(c,['SREM','s','x','x'],1);await eq(c,['SCARD','s'],0);await eq(c,['SMEMBERS','s'],[]);await eq(c,['TYPE','s'],'none')}],
['v-expiry-elapse','expiry',async({c})=>{await c.cmd('SET','t','x','PX',120);let t=await c.cmd('PTTL','t');assert(t>=0&&t<=120);await sleep(200);await eq(c,['GET','t'],null);await eq(c,['PTTL','t'],-2)}],
['v-expiry-persist','expiry',async({c})=>{await c.cmd('SET','t','x');await eq(c,['PTTL','t'],-1);await eq(c,['PEXPIRE','t',5000],1);await eq(c,['PERSIST','t'],1);await eq(c,['PERSIST','t'],0);await eq(c,['PTTL','t'],-1);await eq(c,['PEXPIRE','absent',1],0)}],
['v-transaction-exec','atomic-durable',async({c})=>{await eq(c,['MULTI'],'OK');await eq(c,['SET','a','1'],'QUEUED');await eq(c,['INCR','a'],'QUEUED');await eq(c,['EXEC'],['OK',2])}],
['v-transaction-watch','atomic-durable',async({c,connect})=>{let q=await connect();await c.cmd('WATCH','a');await q.cmd('SET','a','other');await c.cmd('MULTI');await c.cmd('SET','a','mine');await eq(c,['EXEC'],null);await eq(c,['GET','a'],'other')}],
['v-persist-types','atomic-durable',async(ctx)=>{let c=ctx.c;await c.cmd('SET','a','str');await c.cmd('HSET','h','f','v');await c.cmd('RPUSH','l','1','2');await c.cmd('SADD','s','one');await eq(c,['SAVE'],'OK');c=await ctx.restart();await eq(c,['GET','a'],'str');await eq(c,['HGET','h','f'],'v');await eq(c,['LRANGE','l',0,-1],['1','2']);await eq(c,['SMEMBERS','s'],['one'])}],
['v-persist-expiry','atomic-durable',async(ctx)=>{await ctx.c.cmd('SET','t','x','PX',180);await ctx.c.cmd('SAVE');await sleep(220);let c=await ctx.restart();await eq(c,['GET','t'],null)}]
];function chunk(a){let r=[];for(let i=0;i<a.length;i+=2)r.push(a.slice(i,i+2));return r}await run(process.argv[2],cases);
