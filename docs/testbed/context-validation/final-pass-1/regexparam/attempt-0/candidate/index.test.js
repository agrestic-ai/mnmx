import test from 'node:test';
import assert from 'node:assert/strict';
import { parse, inject } from './index.js';

test('static, root, and loose boundaries', () => {
  const { pattern } = parse('/Hello/world');
  for (const path of ['/hello/world', '/HELLO/WORLD/']) assert.ok(pattern.test(path));
  for (const path of ['hello/world', '/hello/world/more', '/hello/worlds']) assert.ok(!pattern.test(path));
  for (const path of ['', '/']) assert.ok(parse('/').pattern.test(path));
  const loose = parse('/api', true).pattern;
  for (const path of ['/api', '/api/', '/api/users']) assert.ok(loose.test(path));
  assert.ok(!loose.test('/apical'));
});

test('parameters, suffixes, and optional segments', () => {
  const result = parse('/users/:user/files/:file.mp4');
  assert.deepEqual(result.keys, ['user', 'file']);
  assert.deepEqual(result.pattern.exec('/users/amy/files/movie.mp4').slice(1), ['amy', 'movie']);
  assert.equal(result.pattern.test('/users/amy/files/movie.webm'), false);
  assert.equal(result.pattern.test('/users//files/movie.mp4'), false);
  const optional = parse('/users/:user?');
  assert.deepEqual(optional.keys, ['user']);
  assert.ok(optional.pattern.test('/users'));
  assert.equal(optional.pattern.exec('/users/amy')[1], 'amy');
});

test('wildcard capture and optional wildcard', () => {
  const result = parse('/files/*');
  assert.deepEqual(result.keys, ['*']);
  assert.equal(result.pattern.exec('/files/a/b.txt')[1], 'a/b.txt');
  const optional = parse('/files/*?');
  assert.ok(optional.pattern.test('/files'));
  assert.equal(optional.pattern.exec('/files/a/b')[1], 'a/b');
});

test('regular expressions pass through', () => {
  const regex = /thing/g;
  assert.deepEqual(parse(regex, true), { keys: false, pattern: regex });
  assert.equal(parse(regex).pattern, regex);
});

test('inject values, missing values, and trailing slash', () => {
  assert.equal(inject('/users/:user/:file.mp4/*/', { user: 'amy', file: 'clip', '*': 'a/b' }), '/users/amy/clip.mp4/a/b/');
  assert.equal(inject('/users/:user/:file.mp4/:extra?/*/', {}), '/users/:user/:file.mp4/');
  assert.equal(inject('/plain/', {}), '/plain/');
  assert.throws(() => inject('/users/:id'), TypeError);
  assert.throws(() => inject('/files/*'), TypeError);
});
