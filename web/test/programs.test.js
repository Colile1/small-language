/**
 * File: programs.test.js
 * Purpose: Saved programs belong to one account and are never overwritten by accident.
 * Author: Colile
 */
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { openStore } from "../server/store.js";
import { makeBrowser, makeLearner, startServer } from "./helper.js";

test("save, open, change and delete", async (t) => {
  const learner = await makeLearner(await startServer(t), "Colile");
  const added = await learner.call("POST", "/api/programs", { name: " first ", source: "show 1\r\nshow \"é\"" });
  assert.equal(added.status, 201);
  const path = `/api/programs/${added.body.id}`;
  const opened = (await learner.call("GET", path)).body;
  assert.deepEqual([opened.name, opened.source], ["first", "show 1\nshow \"é\""]);
  assert.equal((await learner.call("PUT", path, { name: "second", source: "show 2", seen: opened.changed })).status, 200);
  assert.deepEqual((await learner.call("GET", "/api/programs")).body.map((one) => one.name), ["second"]);
  assert.equal((await learner.call("DELETE", path, {})).status, 200);
  assert.equal((await learner.call("GET", path)).status, 404);
});

test("nobody reaches another account's programs", async (t) => {
  const address = await startServer(t);
  const owner = await makeLearner(address, "Colile");
  const other = await makeLearner(address, "Naledi");
  const { id, changed } = (await owner.call("POST", "/api/programs", { name: "mine", source: "show 1" })).body;
  const path = `/api/programs/${id}`;
  assert.equal((await other.call("GET", path)).status, 404);
  assert.equal((await other.call("PUT", path, { name: "mine", source: "show 2", seen: changed })).status, 404);
  assert.equal((await other.call("DELETE", path, {})).status, 404);
  assert.equal((await makeBrowser(address).call("GET", path)).status, 401);
  assert.equal((await owner.call("GET", path)).body.source, "show 1");
});

test("a window that is behind cannot overwrite a newer version", async (t) => {
  const learner = await makeLearner(await startServer(t), "Colile");
  const { id, changed } = (await learner.call("POST", "/api/programs", { name: "mine", source: "show 1" })).body;
  assert.equal((await learner.call("PUT", `/api/programs/${id}`, { name: "mine", source: "show 2", seen: changed })).status, 200);
  assert.equal((await learner.call("PUT", `/api/programs/${id}`, { name: "mine", source: "show 3", seen: changed })).status, 409);
  assert.equal((await learner.call("GET", `/api/programs/${id}`)).body.source, "show 2");
});

test("names are unique, and sizes and numbers are limited", async (t) => {
  const learner = await makeLearner(await startServer(t, { mostPrograms: 2, mostLetters: 50 }), "Colile");
  const add = async (name, source = "show 1") => (await learner.call("POST", "/api/programs", { name, source })).status;
  assert.equal(await add("one"), 201);
  assert.equal(await add("one"), 409);
  assert.equal(await add(""), 400);
  assert.equal(await add("x".repeat(61)), 400);
  assert.equal(await add("two", 5), 400);
  assert.equal(await add("two", "x".repeat(51)), 413);
  assert.equal(await add("two"), 201);
  assert.equal(await add("three"), 409);
});

test("everything is still there after a restart", (t) => {
  const folder = mkdtempSync(join(tmpdir(), "small-"));
  t.after(() => rmSync(folder, { recursive: true }));
  const path = join(folder, "small.db");
  const before = openStore(path);
  before.addAccount("Colile", "00:00", 1);
  before.addProgram(before.accountByName("Colile").id, "mine", "show 1", 2);
  before.close();
  const after = openStore(path);
  assert.equal(after.programs(after.accountByName("colile").id)[0].name, "mine");
  after.close();
});
