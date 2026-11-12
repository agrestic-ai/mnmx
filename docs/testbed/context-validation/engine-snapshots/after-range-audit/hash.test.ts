import { it } from 'node:test';
import assert from 'node:assert/strict';
import { canonical, hashOf } from './hash.ts';
import { attest, Inputs } from './inputs.ts';
import { actors } from './testing/fixture.ts';

it('includes prototype-named own data keys in content identity [inputs.attested#bound]', () => {
  const value = JSON.parse('{"nested":[{"__proto__":{"value":1},"constructor":2}]}');
  assert.equal(canonical(value), '{"nested":[{"__proto__":{"value":1},"constructor":2}]}');
  assert.notEqual(hashOf(value), hashOf({ nested: [{ constructor: 2 }] }));
  assert.notEqual(hashOf(value), hashOf(JSON.parse('{"nested":[{"__proto__":{"value":9},"constructor":2}]}')));
  assert.equal(canonical({ b: 2, a: [1, undefined] }), '{"a":[1,null],"b":2}');
});

it('rejects signed evidence tampered through an own __proto__ key [inputs.attested#bound] [inputs.attested#unknown]', () => {
  const who = actors();
  const trust = { subject: 'candidate', actor: who.builder.id, onBehalfOf: who.ana.id, verify: who.keys.verify };
  const original = attest(who.runner, { name: 'artifact:data', subject: trust.subject, content: {} });
  const injected = { ...original, content: JSON.parse('{"__proto__":{"approved":true}}') };
  const rejected = new Inputs([injected], trust);
  assert.equal(rejected.get(original.name), undefined);
  assert.match(rejected.rejected[0]!.reason, /content does not match/);
  const legitimate = attest(who.runner, { name: original.name, subject: trust.subject, content: injected.content });
  assert.equal(new Inputs([legitimate], trust).get(original.name), legitimate);
});
