import {spawn} from 'node:child_process';
const args=process.argv.slice(2),get=(name,fallback)=>args[args.indexOf(name)+1]||fallback;
const binary=process.env.MEMCACHED_ORIGINAL_BIN||'/tmp/agrestic-standalone5-memcached/memcached-1.6.32/memcached';
const child=spawn(binary,['-l',get('--host','127.0.0.1'),'-p',get('--port','11211'),'-U','0','-t','2','-m','16'],{stdio:'inherit'});
for(const signal of ['SIGTERM','SIGINT'])process.on(signal,()=>child.kill(signal));
child.on('error',e=>{console.error(e);process.exitCode=2;});child.on('exit',code=>{process.exitCode=code??0;});
