const validate=n=>{if(typeof n!=='number'||Number.isNaN(n)||n<=0)throw new TypeError('Invalid maxSize')};
export default class QuickLRU extends Map {constructor({maxSize,maxAge=Infinity,onEviction}={}){super();validate(maxSize);this._maxSize=maxSize;this._maxAge=maxAge;this._onEviction=onEviction;this._cache=new Map()}
 get maxSize(){return this._maxSize}get maxAge(){return this._maxAge}get size(){return this._cache.size}
 _remove(key,notify=true){const item=this._cache.get(key);if(!item)return false;this._cache.delete(key);if(notify)this._onEviction?.(key,item.value);return true}
 _item(key){const item=this._cache.get(key);if(item&&item.expires<=Date.now()){this._remove(key);return undefined}return item}
 set(key,value,{maxAge=this._maxAge}={}){this._cache.delete(key);this._cache.set(key,{value,expires:maxAge===Infinity?Infinity:Date.now()+maxAge});while(this._cache.size>this._maxSize)this._remove(this._cache.keys().next().value);return this}
 get(key){const item=this._item(key);if(!item)return undefined;this._cache.delete(key);this._cache.set(key,item);return item.value}
 peek(key){return this._item(key)?.value}has(key){return Boolean(this._item(key))}delete(key){return this._remove(key,false)}clear(){this._cache.clear()}
 expiresIn(key){const item=this._cache.get(key);return item?(item.expires===Infinity?Infinity:Math.max(0,item.expires-Date.now())):undefined}
 *entriesAscending(){for(const [k] of this._cache){const item=this._item(k);if(item)yield [k,item.value]}} *entriesDescending(){for(const k of [...this._cache.keys()].reverse()){const item=this._item(k);if(item)yield [k,item.value]}}entries(){return this.entriesAscending()}[Symbol.iterator](){return this.entries()}*keys(){for(const [k] of this)yield k}*values(){for(const [,v] of this)yield v}forEach(fn,thisArg){for(const [k,v] of this)fn.call(thisArg,v,k,this)}
 resize(n){validate(n);this._maxSize=n;while(this._cache.size>n)this._remove(this._cache.keys().next().value)}evict(count=1){while(count-->0&&this._cache.size>1)this._remove(this._cache.keys().next().value)} }
