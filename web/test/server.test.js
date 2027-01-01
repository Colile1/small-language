/**
 * File: server.test.js
 * Purpose: The server hands out its pages only, and refuses requests that are broken or come from elsewhere.
 * Author: Colile
 */
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { root } from "../server/config.js";
import { makeLimiter } from "../server/limiter.js";
import { makeBrowser, makeLearner, password, startServer } from "./helper.js";

test("pages are served with safety headers", async (t) => {
  const browser = makeBrowser(await startServer(t));
  const { status, body, headers } = await browser.call("GET", "/");
  assert.equal(status, 200);
  assert.match(body, /<!doctype html>/i);
  assert.match(headers.get("content-security-policy"), /default-src 'none'/);
});

test("nothing outside the pages folder can be read", async (t) => {
  const browser = makeBrowser(await startServer(t));
  for (const path of ["/../start.js", "/%2e%2e/start.js", "/..%5cstart.js", "/README.md", "/local/small.db", "//etc/passwd.html", "/nothing.html"]) {
    assert.equal((await browser.call("GET", path)).status, 404, path);
  }
});

test("every page loads only files that exist, and has no script or style inside it", () => {
  const folder = join(root, "web", "pages");
  const files = readdirSync(folder);
  for (const name of files.filter((one) => one.endsWith(".html"))) {
    const page = readFileSync(join(folder, name), "utf8");
    for (const [, target] of page.matchAll(/(?:src|href)="(?!data:)([^"#?:]+)[^"]*"/g)) assert.ok(files.includes(target), `${name} asks for ${target}`);
    assert.doesNotMatch(page, /<script>|<style|\sstyle=|\son[a-z]+=/, `${name}: the browser would block this`);
  }
});

test("other websites cannot act for a learner", async (t) => {
  const address = await startServer(t);
  const learner = await makeLearner(address, "Colile");
  const add = (headers) => learner.call("POST", "/api/programs", { name: "x", source: "show 1" }, headers);
  assert.equal((await add({ Origin: "https://elsewhere.example" })).status, 403);
  assert.equal((await add({ Origin: "null" })).status, 403);
  assert.equal((await add({ "Content-Type": "text/plain" })).status, 415);
  assert.equal((await add({ Origin: address })).status, 201);
});

test("broken requests get a reason", async (t) => {
  const browser = makeBrowser(await startServer(t));
  const status = async (...request) => (await browser.call(...request)).status;
  assert.equal(await status("POST", "/api/run", "{"), 400);
  assert.equal(await status("POST", "/api/run", "[]"), 400);
  assert.equal(await status("POST", "/api/run", {}), 400);
  assert.equal(await status("POST", "/api/run", { source: "x".repeat(20_001) }), 413);
  assert.equal(await status("POST", "/api/run", { source: "x".repeat(300_000) }), 413);
  assert.equal(await status("GET", "/api/run"), 405);
  assert.equal(await status("GET", "/api/nothing"), 404);
  assert.equal(await status("GET", "/api/programs"), 401);
  assert.equal(await status("POST", "/api/account/remove", { password }), 401);
});

test("a visitor without an account can check and run", async (t) => {
  const browser = makeBrowser(await startServer(t));
  assert.deepEqual((await browser.call("POST", "/api/run", { source: "show 1 + 1" })).body.shown, ["2"]);
  assert.equal((await browser.call("POST", "/api/check", { source: "show 1 +" })).body.problem.line, 1);
  assert.equal((await browser.call("GET", "/api/samples")).body.length, 4);
  assert.match((await browser.call("GET", "/api/guide")).body.text, /^# Language guide/);
});

test("the limiter counts per key and starts again after its time", () => {
  let time = 0;
  const limiter = makeLimiter(2, 100, "Too many.", () => time);
  limiter.use("a");
  limiter.use("a");
  assert.throws(() => limiter.use("a"), { status: 429 });
  limiter.use("b");
  time = 100;
  limiter.use("a");
});
