export const pMapSkip = Symbol('skip');
export default async function pMap(iterable, mapper, {concurrency=Infinity,stopOnError=true,signal}={}) {
 if(typeof mapper !== 'function' || !(concurrency===Infinity || Number.isInteger(concurrency)&&concurrency>0)) throw new TypeError('Invalid mapper or concurrency');
 if(signal?.aborted) throw signal.reason;
 const iterator=iterable[Symbol.asyncIterator]?.() ?? iterable[Symbol.iterator]();
 let index=0, done=false, failed=false, lock=Promise.resolve(); const results=[], errors=[];
 const next=()=>{const result=lock.then(async()=>{if(done||failed)return {done:true}; const item=await iterator.next(); if(item.done){done=true;return item;} return {...item,index:index++};}); lock=result.then(()=>{},()=>{}); return result;};
 const worker=async()=>{while(!done&&!failed){let item; try{item=await next(); if(item.done)return; const value=await item.value; results[item.index]=await mapper(value,item.index);}catch(error){if(stopOnError){failed=true; throw error;} errors[item?.index ?? index++]=error;}}};
 const work= concurrency===Infinity ? (async()=>{const pending=[]; while(!done&&!failed){const item=await next(); if(item.done) break; pending.push((async()=>{try{results[item.index]=await mapper(await item.value,item.index);}catch(error){if(stopOnError){failed=true; throw error;} errors[item.index]=error;}})()); if(stopOnError) pending.at(-1).catch(()=>{});} await Promise.all(pending);})() : Promise.all(Array.from({length:concurrency},worker));
 let abort; const aborted=signal && new Promise((_,reject)=>{abort=()=>{failed=true;reject(signal.reason)};signal.addEventListener('abort',abort,{once:true});});
 try{await (aborted?Promise.race([work,aborted]):work);} finally {if(abort)signal.removeEventListener('abort',abort);}
 if(errors.some(()=>true)) throw new AggregateError(errors.filter(()=>true));
 return results.filter(value=>value!==pMapSkip);
}
