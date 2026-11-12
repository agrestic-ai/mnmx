export const pMapSkip = Symbol('pMapSkip');
export default async function pMap(iterable, mapper, options={}) {
 const {concurrency=Infinity,stopOnError=true,signal}=options;
 if(typeof mapper !== 'function' || !(concurrency===Infinity || Number.isInteger(concurrency)&&concurrency>0)) throw new TypeError('Invalid mapper or concurrency');
 if(signal?.aborted) throw signal.reason;
 const iterator=iterable[Symbol.asyncIterator]?.() ?? iterable[Symbol.iterator](); let index=0, done=false, running=0, settled=false; const results=[], errors=[];
 return new Promise((resolve,reject)=>{
  const abort=()=>finishReject(signal.reason); signal?.addEventListener('abort',abort,{once:true});
  function finishReject(error){if(!settled){settled=true; signal?.removeEventListener('abort',abort); reject(error);}}
  function finish(){if(!settled && done && running===0){settled=true; signal?.removeEventListener('abort',abort); const failures=errors.filter(x=>x); if(failures.length) reject(new AggregateError(failures.map(x=>x.error))); else resolve(results.filter(x=>x!==pMapSkip));}}
  async function pull(){if(settled||done)return; running++; try { const step=await iterator.next(); if(step.done){done=true; return;} const i=index++; try {results[i]=await mapper(await step.value,i);} catch(error){if(stopOnError){finishReject(error);return;} errors[i]={error};} } catch(error){finishReject(error);} finally {running--; if(!settled&&!done) pump(); finish();}}
  function pump(){while(!settled&&!done&&running<concurrency){pull(); if(concurrency===Infinity && running>=1024) break;}}
  pump();
 });
}
