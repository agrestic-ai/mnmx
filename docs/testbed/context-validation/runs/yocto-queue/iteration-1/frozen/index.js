/** A FIFO queue with non-destructive iteration and destructive draining. */
export default class Queue {
	#items = [];
	#head = 0;

	get size() {
		return this.#items.length - this.#head;
	}

	enqueue(value) {
		this.#items.push(value);
	}

	dequeue() {
		if (this.size === 0) {
			return undefined;
		}

		const value = this.#items[this.#head];
		this.#items[this.#head] = undefined;
		this.#head++;
		this.#compactIfEmpty();
		return value;
	}

	peek() {
		return this.#items[this.#head];
	}

	clear() {
		this.#items = [];
		this.#head = 0;
	}

	*[Symbol.iterator]() {
		for (let index = this.#head; index < this.#items.length; index++) {
			yield this.#items[index];
		}
	}

	*drain() {
		while (this.size > 0) {
			yield this.dequeue();
		}
	}

	#compactIfEmpty() {
		if (this.#head === this.#items.length) {
			this.#items = [];
			this.#head = 0;
		}
	}
}
