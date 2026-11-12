function validate(n){if(!(n===Infinity || Number.isInteger(n)&&n>0))throw new TypeError('Concurrency must be a positive integer or Infinity')}
export default function pLimit(options){let concurrency=typeof options==='object'&&options!==null?options.concurrency:options;const rejectOnClear=typeof options==='object'&&options!==null&&options.rejectOnClear;validate(concurrency);let active=0;const queue=[];
 const run=()=>{while(active<concurrency&&queue.length){const task=queue.shift();active++;Promise.resolve().then(()=>task.fn(...task.args)).then(value=>{active--;run();task.resolve(value)},error=>{active--;run();task.reject(error)})}};
 const limit=(fn,...args)=>new Promise((resolve,reject)=>{queue.push({fn,args,resolve,reject});run()});
 Object.defineProperties(limit,{activeCount:{get:()=>active},pendingCount:{get:()=>queue.length},concurrency:{get:()=>concurrency,set:value=>{validate(value);concurrency=value;queueMicrotask(run)}}});
 limit.clearQueue=()=>{const pending=queue.splice(0);if(rejectOnClear)for(const task of pending)task.reject(new DOMException('The operation was aborted','AbortError'))};
 limit.map=(iterable,mapper)=>Promise.all(Array.from(iterable,(value,index)=>limit(mapper,value,index)));return limit;
}
export function limitFunction(fn,options){const limit=pLimit(options);return (...args)=>limit(fn,...args)}
