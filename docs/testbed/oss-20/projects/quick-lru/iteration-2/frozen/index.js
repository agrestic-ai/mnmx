export default class QuickLRU extends Map {
 #cache=new Map(); #maxSize; #maxAge; #onEviction;
 constructor({maxSize,maxAge=Infinity,onEviction}={}){super();this.#validate(maxSize);this.#maxSize=maxSize;this.#maxAge=maxAge;this.#onEviction=onEviction;}
 #validate(n){if(typeof n!=='number'||!Number.isFinite(n)||n<=0)throw new TypeError('maxSize must be positive');}
 #remove(key,notify){const entry=this.#cache.get(key);if(!entry)return false;this.#cache.delete(key);if(notify)this.#onEviction?.(key,entry.value);return true;}
 #live(key){const entry=this.#cache.get(key);if(entry && entry.expires<=Date.now()){this.#remove(key,true);return undefined;}return entry;}
 set(key,value,{maxAge=this.#maxAge}={}){this.#cache.delete(key);this.#cache.set(key,{value,expires:maxAge===Infinity?Infinity:Date.now()+maxAge});while(this.#cache.size>this.#maxSize)this.#remove(this.#cache.keys().next().value,true);return this;}
 get(key){const entry=this.#live(key);if(!entry)return undefined;this.#cache.delete(key);this.#cache.set(key,entry);return entry.value;}
 peek(key){return this.#live(key)?.value;} has(key){return !!this.#live(key);} delete(key){return this.#remove(key,false);} clear(){this.#cache.clear();}
 get size(){return this.#cache.size;} get maxSize(){return this.#maxSize;} get maxAge(){return this.#maxAge;}
 expiresIn(key){const entry=this.#cache.get(key);return entry?entry.expires===Infinity?Infinity:Math.max(0,entry.expires-Date.now()):undefined;}
 *entries(){for(const key of this.#cache.keys()){const entry=this.#live(key);if(entry)yield [key,entry.value];}} entriesAscending(){return this.entries();} *entriesDescending(){for(const key of [...this.#cache.keys()].reverse()){const entry=this.#live(key);if(entry)yield [key,entry.value];}}
 *keys(){for(const [key] of this.entries())yield key;} *values(){for(const [,value] of this.entries())yield value;} [Symbol.iterator](){return this.entries();} forEach(fn,thisArg){for(const [key,value] of this.entries())fn.call(thisArg,value,key,this);}
 resize(n){this.#validate(n);this.#maxSize=n;while(this.#cache.size>n)this.#remove(this.#cache.keys().next().value,true);} evict(count=1){while(count-->0&&this.#cache.size>1)this.#remove(this.#cache.keys().next().value,true);}
}
