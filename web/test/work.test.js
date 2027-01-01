/**
 * File: work.test.js
 * Purpose: All work of one person can be taken to another place, and loading it never replaces or half loads anything.
 * Author: Colile
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { makeStore } from "../browser/store.js";
import { limits } from "../server/limits.js";
import { makeWork } from "../server/work.js";
import { makeBrowser, makeLearner, startServer } from "./helper.js";

const file = (programs, lessons = []) => ({ kind: "colile's_small_language work", version: 1, programs, lessons });
const program = (name, source, changed = 5) => ({ name, source, changed });

/** The browser version's store in memory. Inputs: the most letters it holds. */
function makeMemory(room = Infinity) {
  let kept = null;
  const storage = { getItem: () => kept, setItem: (_, text) => { if (text.length > room) throw new Error("quota"); kept = text; } };
  const store = makeStore(storage);
  return { store, work: makeWork(store, { ...limits, mostPrograms: 5 }, ["show", "names"], () => 100) };
}

test("work moves from one account to another, and a second time adds nothing", async (t) => {
  const address = await startServer(t);
  const [from, to] = [await makeLearner(address, "Colile"), await makeLearner(address, "Naledi")];
  await from.call("POST", "/api/programs", { name: "marks", source: "show \"é 😀\"" });
  await from.call("POST", "/api/lessons/show/check", { source: (await from.call("GET", "/api/lessons/show")).body.answer });
  const work = (await from.call("GET", "/api/work")).body;
  assert.equal(JSON.stringify(work).includes("Colile"), false, "the file does not name its owner");

  await to.call("POST", "/api/programs", { name: "marks", source: "show 1" });
  const first = (await to.call("POST", "/api/work", work)).body;
  assert.deepEqual(first, { added: 1, same: 0, renamed: [{ from: "marks", to: "marks (2)" }], lessons: 1 });
  assert.deepEqual((await to.call("POST", "/api/work", work)).body, { added: 0, same: 1, renamed: [], lessons: 0 });
  assert.deepEqual((await to.call("GET", "/api/work")).body.programs.map(({ name, source }) => [name, source]).sort(), [["marks (2)", "show \"é 😀\""], ["marks", "show 1"]]);
  assert.equal((await to.call("GET", "/api/lessons")).body.find(({ id }) => id === "show").finished, true);
});

test("only somebody with an account can take or bring work, and only they may send a large file", async (t) => {
  const address = await startServer(t);
  const visitor = makeBrowser(address);
  const large = file(Array.from({ length: 90 }, (_, i) => program(`p${i}`, "é".repeat(19_000))));
  assert.equal((await visitor.call("GET", "/api/work")).status, 401);
  assert.equal((await visitor.call("POST", "/api/work", file([]))).status, 401);
  assert.equal((await visitor.call("POST", "/api/work", large)).status, 413);
  const learner = await makeLearner(address, "Colile");
  assert.equal((await learner.call("POST", "/api/work", large)).body.added, 90);
  assert.equal((await learner.call("POST", "/api/programs", { name: "x", source: "", extra: "x".repeat(300_000) })).status, 413);
});

test("a file with anything wrong in it loads nothing", () => {
  const { store, work } = makeMemory();
  const good = program("good", "show 1");
  const wrong = [
    {}, { ...file([]), version: 2 }, { ...file([]), programs: {} }, file([null]), file([good, program("", "x")]), file([good, program("a\u0000", "x")]),
    file([good, program("a", 5)]), file([good, program("a", "x".repeat(20_001))]), file([good, program("a", "x", "yesterday")]), file([good, program("a", "x", -1)]),
    file([good], [{ lesson: "show", source: null, finished: 1 }]),
  ];
  for (const one of wrong) assert.throws(() => work.bring(1, one), (error) => error.status === 400 || error.status === 413, JSON.stringify(one).slice(0, 80));
  assert.throws(() => work.bring(1, file(["a", "b", "c", "d", "e", "f"].map((name) => program(name, name)))), { status: 409, message: /Nothing was loaded/ });
  assert.deepEqual(store.programs(1), []);
});

test("a full browser keeps what it had", () => {
  const { store, work } = makeMemory(300);
  work.bring(1, file([program("small", "show 1")]));
  assert.throws(() => work.bring(1, file([program("one", "show 2"), program("two", "x".repeat(400))])), /no room left/);
  assert.deepEqual(store.programs(1).map(({ name }) => name), ["small"]);
});

test("names with a number stay unique and short, and finished lessons are kept as they were", () => {
  const { store, work } = makeMemory();
  const long = `${"x".repeat(57)}😀`;
  const result = work.bring(1, file([program(long, "1"), program(long, "2"), program(long, "3"), program(long, "2")], [{ lesson: "show", source: "mine", finished: 3 }]));
  assert.equal(result.added, 3);
  assert.equal(result.same, 1);
  const names = store.programs(1).map(({ name }) => name);
  assert.equal(new Set(names).size, 3);
  assert.ok(names.every((name) => name.length <= 60 && name.isWellFormed()), names.join("\n"));
  work.bring(1, file([], [{ lesson: "show", source: "other", finished: 4 }, { lesson: "gone", source: "x", finished: 4 }, { lesson: "names", source: "n", finished: 900 }]));
  assert.deepEqual(store.lessons(1), [{ lesson: "show", source: "mine", finished: 3 }, { lesson: "names", source: "n", finished: 100 }]);
  store.addProgram(1, "later", "", 6);
  assert.equal(new Set(store.programs(1).map(({ id }) => id)).size, 4, "every program has its own number");
});
