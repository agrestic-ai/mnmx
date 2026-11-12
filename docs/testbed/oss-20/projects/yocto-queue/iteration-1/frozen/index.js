export default class Queue {
 #items=[]; #head=0;
 enqueue(value){this.#items.push(value)}
 dequeue(){if(!this.size)return undefined; const value=this.#items[this.#head++]; if(!this.size)this.clear(); return value}
 peek(){return this.#items[this.#head]}
 clear(){this.#items=[];this.#head=0}
 get size(){return this.#items.length-this.#head}
 *[Symbol.iterator](){for(let i=this.#head;i<this.#items.length;i++)yield this.#items[i]}
 *drain(){while(this.size)yield this.dequeue()}
}
