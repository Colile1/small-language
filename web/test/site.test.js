/**
 * File: site.test.js
 * Purpose: The browser version is complete, saves like the server, and runs the language the same way.
 * Author: Colile
 */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { appendFileSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { makeLanguage } from "../browser/language.js";
import { makeStore } from "../browser/store.js";
import { runCommand } from "../browser/wasi.js";
import { checkLesson } from "../lessons/checker.js";
import { lessons } from "../lessons/index.js";
import { samples } from "../server/files.js";
import { limits } from "../server/limits.js";
import { makePrograms } from "../server/programs.js";
import { buildSite, wasm, writeOffline } from "../tools/site.js";

/** A browser's storage in memory. */
function makeStorage() {
  const kept = new Map();
  return { getItem: (key) => kept.get(key) ?? null, setItem: (key, text) => { kept.set(key, text); } };
}

test("the site holds every file it asks for, and nothing of the server's secrets", (t) => {
  const folder = mkdtempSync(join(tmpdir(), "small-site-"));
  t.after(() => rmSync(folder, { recursive: true }));
  buildSite(folder);
  const files = readdirSync(folder, { recursive: true }).map((name) => name.replaceAll("\\", "/"));
  for (const name of files.filter((one) => one.endsWith(".html"))) {
    const page = readFileSync(join(folder, name), "utf8");
    assert.match(page, /Content-Security-Policy/);
    for (const [, target] of page.matchAll(/(?:src|href)="(?!https:)(?:\/small-language\/)?([^"#?:]+)[^"]*"/g)) assert.ok(files.includes(target), `${name} asks for ${target}`);
    assert.doesNotMatch(page, /data-only/);
  }
  for (const name of files.filter((one) => /^(server|lessons|browser)\/.*\.js$/.test(one))) {
    const script = readFileSync(join(folder, name), "utf8");
    assert.doesNotMatch(script, /from "node:/, `${name} needs Node`);
    for (const [, target] of script.matchAll(/(?:from |import\()"(\.[^"]+)"/g)) assert.ok(existsSync(join(folder, dirname(name), target)), `${name} asks for ${target}`);
  }
  assert.ok(!files.some((name) => /account|store\.js$/.test(name) && name !== "browser/store.js"));
});

test("the list for use without internet holds every file with its hash, and changes with any file", (t) => {
  const folder = mkdtempSync(join(tmpdir(), "small-site-"));
  t.after(() => rmSync(folder, { recursive: true }));
  buildSite(folder);
  const read = () => new Function(`${readFileSync(join(folder, "sw.js"), "utf8").split("/**")[0]} return { version, files };`)();
  const { version, files } = read();
  const onDisk = readdirSync(folder, { recursive: true }).map((name) => name.replaceAll("\\", "/")).filter((name) => name.includes(".") && name !== "sw.js");
  assert.deepEqual(Object.keys(files).sort(), onDisk.sort());
  for (const [name, hash] of Object.entries(files)) assert.equal(hash, `sha256-${createHash("sha256").update(readFileSync(join(folder, name))).digest("base64")}`, name);
  writeOffline(folder);
  assert.equal(read().version, version, "the same files give the same version");
  appendFileSync(join(folder, "theme.css"), "/* changed */");
  writeOffline(folder);
  assert.notEqual(read().version, version);
});

test("programs saved in a browser follow the same rules", () => {
  const storage = makeStorage();
  let time = 1;
  const programs = makePrograms(makeStore(storage), limits, () => time++);
  const first = programs.add(1, { name: "one", source: "show 1" });
  const second = programs.add(1, { name: "two", source: "show 2" });
  assert.deepEqual(programs.list(1).map((one) => one.name), ["two", "one"]);
  assert.throws(() => programs.add(1, { name: "one", source: "" }), { status: 409 });
  const changed = programs.change(1, String(first.id), { name: "one", source: "show 3", seen: first.changed });
  assert.throws(() => programs.change(1, String(first.id), { name: "one", source: "show 4", seen: first.changed }), { status: 409 });
  assert.equal(makePrograms(makeStore(storage), limits).open(1, String(first.id)).source, "show 3");
  programs.remove(1, String(second.id));
  assert.throws(() => programs.remove(1, String(second.id)), { status: 404 });
  assert.notEqual(programs.add(1, { name: "three", source: "" }).id, second.id, "a number is never used again");
  assert.ok(changed.changed > first.changed);
});

test("a browser that cannot save says so", () => {
  const full = makeStore({ getItem: () => null, setItem: () => { throw new Error("quota"); } });
  assert.throws(() => full.addProgram(1, "x", "", 1), /no room left/);
  assert.throws(() => makeStore({ getItem: () => "{" }).programs(1), /does not allow saving/);
});

/** A worker that answers as told. */
function fakeWorker(answer) {
  const worker = { terminate() { worker.ended = true; }, postMessage(request) { const data = answer(request); if (data) setTimeout(() => worker.onmessage?.({ data })); } };
  setTimeout(() => worker.onmessage?.({ data: { ready: true } }));
  return worker;
}

test("an endless program is stopped, and the next one gets a fresh worker", async () => {
  const started = [];
  const language = makeLanguage(30, () => { const one = fakeWorker(({ source }) => (source === "endless" ? null : { report: { shown: [source] } })); started.push(one); return one; });
  const [stopped, good, more] = await Promise.all([language.run("endless"), language.run("a"), language.check("b")]);
  assert.match(stopped.problem.reason, /was stopped/);
  assert.deepEqual([good.shown, more.shown], [["a"], ["b"]]);
  assert.deepEqual(started.map((one) => Boolean(one.ended)), [true, false]);
});

test("the WebAssembly language solves every lesson and keeps its limits", { skip: !existsSync(wasm) && "local/small.wasm is not here; GitHub builds it" }, async () => {
  const module = await WebAssembly.compile(readFileSync(wasm));
  const run = async (source) => JSON.parse((await runCommand(module, ["report", "run"], source)).output);
  const language = { run };
  for (const lesson of lessons) {
    const answered = await checkLesson(language, lesson, lesson.answer);
    assert.ok(answered.passed, `${lesson.id}: ${answered.message}`);
    assert.equal((await checkLesson(language, lesson, lesson.start)).passed, false, lesson.id);
  }
  for (const { name, source } of samples()) assert.equal((await run(source)).problem, null, name);
  assert.deepEqual((await run("show \"café €\"\nshow 1 / 0")).shown, ["\"café €\""]);
  assert.match((await run("deep n = 1 + deep n\nshow deep 1")).problem.reason, /was stopped/);
  assert.match((await run("loop n = loop n\nshow loop 1")).problem.reason, /was stopped/);
});
