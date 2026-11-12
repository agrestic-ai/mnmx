const validate = n => { if (!(n === Infinity || Number.isInteger(n) && n > 0)) throw new TypeError('Expected concurrency to be a positive integer'); };
export default function pLimit(options) {
 let concurrency = typeof options === 'object' && options !== null ? options.concurrency : options;
 const rejectOnClear = typeof options === 'object' && options !== null && options.rejectOnClear;
 validate(concurrency);
 let active = 0; const queue = [];
 const drain = () => { while (active < concurrency && queue.length) { const task = queue.shift(); active++; Promise.resolve().then(() => task.fn(...task.args)).then(task.resolve, task.reject).finally(() => { active--; drain(); }); } };
 const limit = (fn, ...args) => new Promise((resolve, reject) => { queue.push({fn,args,resolve,reject}); drain(); });
 Object.defineProperties(limit, {activeCount:{get:()=>active}, pendingCount:{get:()=>queue.length}, concurrency:{get:()=>concurrency,set:value=>{validate(value); concurrency=value; queueMicrotask(drain);}}});
 limit.clearQueue = () => { const removed=queue.splice(0); if (rejectOnClear) for (const item of removed) item.reject(new DOMException('The operation was aborted', 'AbortError')); };
 limit.map = (iterable, mapper) => Promise.all(Array.from(iterable, (value,index)=>limit(mapper,value,index)));
 return limit;
}
export function limitFunction(fn, options) { const limit=pLimit(options); return (...args)=>limit(fn,...args); }
