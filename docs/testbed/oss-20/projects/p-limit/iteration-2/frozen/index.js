function validate(n) { if (!(n === Infinity || Number.isInteger(n) && n > 0)) throw new TypeError('Concurrency must be a positive integer'); }
export default function pLimit(options) {
 let concurrency = typeof options === 'number' ? options : options?.concurrency; validate(concurrency);
 const rejectOnClear = typeof options === 'object' && options?.rejectOnClear; let active = 0; const queue = [];
 function pump() { while (active < concurrency && queue.length) { const {fn,args,resolve,reject} = queue.shift(); active++; Promise.resolve().then(() => fn(...args)).then(value => {active--; pump(); resolve(value);}, error => {active--; pump(); reject(error);}); } }
 function limit(fn,...args) { return new Promise((resolve,reject) => { queue.push({fn,args,resolve,reject}); pump(); }); }
 Object.defineProperties(limit,{activeCount:{get:()=>active},pendingCount:{get:()=>queue.length},concurrency:{get:()=>concurrency,set(value){validate(value); concurrency=value; pump();}}});
 limit.clearQueue=()=>{const removed=queue.splice(0); if(rejectOnClear) for(const item of removed) item.reject(new DOMException('Queue cleared','AbortError'));};
 limit.map=(iterable,mapper)=>Promise.all(Array.from(iterable,(v,i)=>limit(mapper,v,i)));
 return limit;
}
export function limitFunction(fn,options) {const limit=pLimit(options); return (...args)=>limit(fn,...args);}
