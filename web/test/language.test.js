/**
 * File: language.test.js
 * Purpose: Programs run within their limits, and one bad program does not hurt the others.
 * Author: Colile
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { program } from "../server/config.js";
import { limits } from "../server/limits.js";
import { makeLanguage } from "../server/language.js";

const language = makeLanguage({ program, ...limits });

test("a program gives its values, types and steps", async () => {
  const report = await language.run("double x = x * 2\nshow double 4\nshow \"café €\"");
  assert.deepEqual(report.shown, ["8", "\"café €\""]);
  assert.deepEqual(report.types, [{ name: "double", type: "Number -> Number" }]);
  assert.ok(report.steps > 0);
  assert.equal(report.problem, null);
});

test("a mistake keeps what was shown before it, and says where it is", async () => {
  const { shown, problem } = await language.run("show 1\nshow 1 / 0");
  assert.deepEqual(shown, ["1"]);
  assert.deepEqual([problem.line, problem.column], [2, 6]);
});

test("checking finds mistakes without running", async () => {
  assert.equal((await language.check("show 1 / 0")).problem, null);
  assert.match((await language.check("show totl")).problem.reason, /nothing called totl/);
});

test("programs that never end or grow without end are stopped, side by side with a good one", async () => {
  const [endless, deep, text, printed, good] = await Promise.all([
    language.run("loop n = loop n\nshow loop 1"),
    language.run("deep n = 1 + deep n\nshow deep 1"),
    language.run("grow n t = if n == 0 then t else grow (n - 1) (t & t)\nshow textLength (grow 60 \"a\")"),
    language.run("type T = L | N T T\ntree n t = if n == 0 then t else tree (n - 1) (N t t)\nshow textLength (toText (tree 60 L))"),
    language.run("show 1"),
  ]);
  for (const report of [endless, deep, text, printed]) assert.match(report.problem.reason, /was stopped/);
  assert.deepEqual(good.shown, ["1"]);
});

test("a program that does not stop by itself is killed", async () => {
  const strict = makeLanguage({ program, ...limits, killAfter: 1 });
  assert.match((await strict.run("loop n = loop n\nshow loop 1")).problem.reason, /was stopped/);
});

test("too many at once are refused, and the rest still finish", async () => {
  const narrow = makeLanguage({ program, ...limits, atOnce: 1, mostWaiting: 2 });
  const results = await Promise.allSettled(Array.from({ length: 5 }, () => narrow.run("show 1")));
  assert.deepEqual(results.map((result) => result.status), ["fulfilled", "fulfilled", "fulfilled", "rejected", "rejected"]);
  assert.equal(results[4].reason.status, 503);
  assert.deepEqual((await narrow.run("show 2")).shown, ["2"], "the turn is given back");
});

test("a missing language is explained", async () => {
  const missing = makeLanguage({ ...limits, program: `${program}-missing` });
  await assert.rejects(missing.run("show 1"), /npm run setup/);
});
