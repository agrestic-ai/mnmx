/** A FIFO queue with non-destructive iteration and destructive draining. */
export default class Queue {
	#head;
	#tail;
	#size = 0;

	get size() {
		return this.#size;
	}

	enqueue(value) {
		const node = {value, next: undefined};
		if (this.#tail) {
			this.#tail.next = node;
		} else {
			this.#head = node;
		}
		this.#tail = node;
		this.#size++;
	}

	dequeue() {
		const node = this.#head;
		if (node === undefined) {
			return undefined;
		}

		this.#head = node.next;
		this.#size--;
		if (this.#head === undefined) {
			this.#tail = undefined;
		}
		return node.value;
	}

	peek() {
		return this.#head?.value;
	}

	clear() {
		this.#head = undefined;
		this.#tail = undefined;
		this.#size = 0;
	}

	*[Symbol.iterator]() {
		for (let node = this.#head; node; node = node.next) {
			yield node.value;
		}
	}

	*drain() {
		while (this.size > 0) {
			yield this.dequeue();
		}
	}
}
