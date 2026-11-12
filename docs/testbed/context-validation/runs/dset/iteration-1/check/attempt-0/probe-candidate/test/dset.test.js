import test from "node:test";
import assert from "node:assert/strict";
import { dset } from "../index.js";

test("creates nested object chain and returns undefined", () => {
  const target = {};
  assert.equal(dset(target, "a.b.c", 3), undefined);
  assert.deepEqual(target, { a: { b: { c: 3 } } });
});

test("creates arrays for nonnegative integer following keys", () => {
  const target = {};
  dset(target, "items.0.name", "Ada");
  assert.deepEqual(target, { items: [{ name: "Ada" }] });
  assert.ok(Array.isArray(target.items));
});

test("accepts array paths with numeric segments", () => {
  const target = {};
  dset(target, ["rows", 2, "value"], "ok");
  assert.ok(Array.isArray(target.rows));
  assert.equal(target.rows[2].value, "ok");
});

test("reuses existing containers and preserves unrelated siblings", () => {
  const branch = { keep: true };
  const list = [];
  const target = { branch, list, sibling: 7 };
  dset(target, "branch.added", 1);
  dset(target, ["list", 0], "x");
  assert.equal(target.branch, branch);
  assert.equal(target.list, list);
  assert.deepEqual(target, { branch: { keep: true, added: 1 }, list: ["x"], sibling: 7 });
});

test("replaces primitive intermediates", () => {
  const target = { a: false };
  dset(target, "a.b", 1);
  assert.deepEqual(target, { a: { b: 1 } });
});

test("overwrites final values without merging", () => {
  const target = { a: { old: 1 } };
  const replacement = { fresh: 2 };
  dset(target, "a", replacement);
  assert.equal(target.a, replacement);
  assert.deepEqual(target, { a: { fresh: 2 } });
});

test("retains assigned value reference identity", () => {
  const target = {};
  const value = { marker: true };
  dset(target, "a.b", value);
  assert.equal(target.a.b, value);
});

test("aborts dangerous segments without pollution", () => {
  const target = {};
  dset(target, "safe.__proto__.polluted", true);
  dset(target, ["constructor", "prototype", "polluted"], true);
  dset(target, "prototype.x", true);
  assert.deepEqual(target, { safe: {} });
  assert.equal(Object.prototype.polluted, undefined);
  assert.equal(Object.hasOwn(target.safe, "__proto__"), false);
  assert.equal(Object.hasOwn(target, "constructor"), false);
  assert.equal(Object.hasOwn(target, "prototype"), false);
});

test("empty array path leaves target unchanged", () => {
  const target = { unchanged: true };
  dset(target, [], 9);
  assert.deepEqual(target, { unchanged: true });
});

test("stores null, undefined and false as own final properties", () => {
  const target = {};
  dset(target, "nil", null);
  dset(target, "missing", undefined);
  dset(target, "off", false);
  assert.equal(Object.hasOwn(target, "nil"), true);
  assert.equal(Object.hasOwn(target, "missing"), true);
  assert.equal(Object.hasOwn(target, "off"), true);
  assert.equal(target.nil, null);
  assert.equal(target.missing, undefined);
  assert.equal(target.off, false);
});
