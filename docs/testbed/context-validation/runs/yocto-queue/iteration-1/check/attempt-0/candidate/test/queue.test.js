import test from 'node:test';
import assert from 'node:assert/strict';
import Queue from '../index.js';

test('empty queue reports zero and returns undefined from dequeue and peek', () => {
	const queue = new Queue();
	assert.equal(queue.size, 0);
	assert.equal(queue.dequeue(), undefined);
	assert.equal(queue.peek(), undefined);
	assert.equal(queue.size, 0);
});

test('enqueue and dequeue preserve FIFO order and update size', () => {
	const queue = new Queue();
	queue.enqueue('first');
	queue.enqueue('second');
	assert.equal(queue.size, 2);
	assert.equal(queue.dequeue(), 'first');
	assert.equal(queue.size, 1);
	queue.enqueue('third');
	assert.deepEqual([...queue], ['second', 'third']);
	assert.equal(queue.dequeue(), 'second');
	assert.equal(queue.dequeue(), 'third');
	assert.equal(queue.size, 0);
});

test('peek observes the head without removing it', () => {
	const queue = new Queue();
	queue.enqueue(12);
	queue.enqueue(13);
	assert.equal(queue.peek(), 12);
	assert.equal(queue.size, 2);
	assert.equal(queue.dequeue(), 12);
});

test('undefined, null, false, and object identity are stored as values', () => {
	const object = {key: 'value'};
	const queue = new Queue();
	for (const value of [undefined, null, false, object]) queue.enqueue(value);
	assert.equal(queue.size, 4);
	assert.equal(queue.dequeue(), undefined);
	assert.equal(queue.dequeue(), null);
	assert.equal(queue.dequeue(), false);
	assert.equal(queue.dequeue(), object);
});

test('ordinary iteration yields FIFO values without consuming them', () => {
	const queue = new Queue();
	queue.enqueue('a');
	queue.enqueue('b');
	queue.enqueue('c');
	assert.deepEqual([...queue], ['a', 'b', 'c']);
	assert.deepEqual([...queue], ['a', 'b', 'c']);
	assert.equal(queue.size, 3);
});

test('clear empties the queue and the instance can be reused', () => {
	const queue = new Queue();
	queue.enqueue('stale');
	queue.enqueue('also stale');
	queue.clear();
	assert.equal(queue.size, 0);
	assert.deepEqual([...queue], []);
	queue.enqueue('fresh');
	assert.equal(queue.dequeue(), 'fresh');
	assert.equal(queue.size, 0);
});

test('fully consumed drain yields FIFO values and empties the queue', () => {
	const queue = new Queue();
	queue.enqueue(1);
	queue.enqueue(2);
	queue.enqueue(3);
	assert.deepEqual([...queue.drain()], [1, 2, 3]);
	assert.equal(queue.size, 0);
	assert.deepEqual([...queue], []);
});

test('partial drain removes only values already yielded', () => {
	const queue = new Queue();
	queue.enqueue('a');
	queue.enqueue('b');
	queue.enqueue('c');
	const iterator = queue.drain();
	assert.deepEqual(iterator.next(), {value: 'a', done: false});
	assert.equal(queue.size, 2);
	iterator.return();
	assert.deepEqual([...queue], ['b', 'c']);
});

test('repeated emptying and refilling does not retain stale entries', () => {
	const queue = new Queue();
	for (let cycle = 0; cycle < 5; cycle++) {
		queue.enqueue(cycle);
		queue.enqueue(cycle + 100);
		assert.equal(queue.dequeue(), cycle);
		assert.equal(queue.dequeue(), cycle + 100);
		assert.equal(queue.size, 0);
		queue.enqueue(`new-${cycle}`);
		assert.deepEqual([...queue], [`new-${cycle}`]);
		queue.clear();
	}
	queue.enqueue('last');
	assert.deepEqual([...queue], ['last']);
});
