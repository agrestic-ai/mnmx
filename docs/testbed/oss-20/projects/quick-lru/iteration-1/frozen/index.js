export default class QuickLRU extends Map {
 #data=new Map();#maxSize;#maxAge;#onEviction;
 constructor({maxSize,maxAge=Infinity,onEviction}={}){super();this.#validate(maxSize);this.#maxSize=maxSize;this.#maxAge=maxAge;this.#onEviction=onEviction}
 #validate(n){if(typeof n!=='number'||!Number.isInteger(n)||n<=0)throw new TypeError('maxSize must be a positive integer')}
 #remove(key,notify){const item=this.#data.get(key);if(!item)return false;this.#data.delete(key);if(notify)this.#onEviction?.(key,item.value);return true}
 #get(key,promote=false){const item=this.#data.get(key);if(!item)return undefined;if(item.expiry<=Date.now()){this.#remove(key,true);return undefined}if(promote){this.#data.delete(key);this.#data.set(key,item)}return item}
 set(key,value,{maxAge=this.#maxAge}={}){this.#data.delete(key);this.#data.set(key,{value,expiry:maxAge===Infinity?Infinity:Date.now()+maxAge});while(this.#data.size>this.#maxSize)this.#remove(this.#data.keys().next().value,true);return this}
 get(key){return this.#get(key,true)?.value} peek(key){return this.#get(key)?.value} has(key){return this.#get(key)!==undefined} delete(key){return this.#remove(key,false)} clear(){this.#data.clear()}
 get size(){return this.#data.size}get maxSize(){return this.#maxSize}get maxAge(){return this.#maxAge}
 *entriesAscending(){for(const [key] of this.#data){const item=this.#get(key);if(item)yield [key,item.value]}} *entriesDescending(){for(const key of [...this.#data.keys()].reverse()){const item=this.#get(key);if(item)yield [key,item.value]}} entries(){return this.entriesAscending()} *keys(){for(const [k] of this.entries())yield k} *values(){for(const [,v] of this.entries())yield v} [Symbol.iterator](){return this.entries()} forEach(fn,thisArg){for(const [k,v] of this.entries())fn.call(thisArg,v,k,this)}
 resize(n){this.#validate(n);this.#maxSize=n;while(this.#data.size>n)this.#remove(this.#data.keys().next().value,true)} evict(count=1){while(count-->0&&this.#data.size>1)this.#remove(this.#data.keys().next().value,true)} expiresIn(key){const item=this.#data.get(key);if(!item)return undefined;return item.expiry===Infinity?Infinity:Math.max(0,item.expiry-Date.now())}
}
