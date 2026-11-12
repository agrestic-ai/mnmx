export const pMapSkip=Symbol('pMapSkip');
export default async function pMap(iterable,mapper,{concurrency=Infinity,stopOnError=true,signal}={}){
 if(typeof mapper!=='function'||!(concurrency===Infinity||Number.isInteger(concurrency)&&concurrency>0))throw new TypeError('Invalid mapper or concurrency');if(signal?.aborted)throw signal.reason;
 const iterator=iterable[Symbol.asyncIterator]?.()??iterable[Symbol.iterator]();let index=0,done=false,active=0;const values=[],errors=[];
 return new Promise((resolve,reject)=>{let settled=false;const abort=()=>finish(false,signal.reason);signal?.addEventListener('abort',abort,{once:true});
 function finish(ok,value){if(settled)return;settled=true;signal?.removeEventListener('abort',abort);ok?resolve(value):reject(value)}
 function complete(){if(done&&active===0){const failures=errors.filter((_,i)=>Object.hasOwn(errors,i));if(failures.length)finish(false,new AggregateError(failures));else finish(true,values.filter(x=>x!==pMapSkip))}}
 async function pump(){if(settled)return;while(!done&&!settled&&active<concurrency){active++;let entry;try{entry=await iterator.next()}catch(error){active--;finish(false,error);return}if(settled)return;if(entry.done){done=true;active--;break}const i=index++;Promise.resolve(entry.value).then(v=>mapper(v,i)).then(v=>{values[i]=v},error=>{if(stopOnError)finish(false,error);else errors[i]=error}).finally(()=>{active--;pump();complete()})}complete()}
 pump();});
}
