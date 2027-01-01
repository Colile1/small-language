/**
 * File: accounts.test.js
 * Purpose: Accounts and logins let the owner in and nobody else.
 * Author: Colile
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { makeAccounts } from "../server/accounts.js";
import { openStore } from "../server/store.js";
import { makeBrowser, makeLearner, password, startServer } from "./helper.js";

test("register, log out and log in again", async (t) => {
  const address = await startServer(t);
  const learner = await makeLearner(address, "Colile");
  assert.equal((await learner.call("GET", "/api/me")).body.name, "Colile");
  const old = learner.cookie();
  await learner.call("POST", "/api/account/logout", {});
  assert.equal((await learner.call("GET", "/api/me")).body.name, null);
  learner.useCookie(old);
  assert.equal((await learner.call("GET", "/api/me")).body.name, null, "a copied login ends when its owner logs out");
  assert.equal((await learner.call("POST", "/api/account/login", { name: "colile", password })).body.name, "Colile");
});

test("the login is out of reach of scripts and other websites", async (t) => {
  const address = await startServer(t, { secureCookies: true });
  const { headers } = await makeBrowser(address).call("POST", "/api/account/register", { name: "Colile", password });
  for (const part of ["HttpOnly", "SameSite=Strict", "Secure"]) assert.match(headers.get("set-cookie"), new RegExp(part));
});

test("a wrong password and an unknown name get the same answer", async (t) => {
  const address = await startServer(t);
  await makeLearner(address, "Colile");
  const stranger = makeBrowser(address);
  const wrong = await stranger.call("POST", "/api/account/login", { name: "Colile", password: "wrong password" });
  const unknown = await stranger.call("POST", "/api/account/login", { name: "Nobody", password: "wrong password" });
  assert.equal(wrong.status, 401);
  assert.deepEqual([unknown.status, unknown.body], [wrong.status, wrong.body]);
});

test("guessing is stopped after ten tries, for that name only", async (t) => {
  const address = await startServer(t);
  await makeLearner(address, "Colile");
  await makeLearner(address, "Naledi");
  const stranger = makeBrowser(address);
  for (let n = 0; n < 10; n += 1) assert.equal((await stranger.call("POST", "/api/account/login", { name: "Colile", password: `guess number ${n}` })).status, 401);
  assert.equal((await stranger.call("POST", "/api/account/login", { name: "COLILE", password })).status, 429);
  assert.equal((await stranger.call("POST", "/api/account/login", { name: "Naledi", password })).status, 200);
});

test("bad names and weak passwords are refused with a reason", async (t) => {
  const address = await startServer(t);
  const browser = makeBrowser(address);
  const refused = [["ab", password], ["1abc", password], ["a b c", password], [["Colile"], password], ["Colile", "short"], ["Colile", "aaaaaaaaaaaa"], ["Colile", "colile12345"], ["Colile", 1234567890], ["Colile", undefined]];
  for (const [name, secret] of refused) {
    const { status, body } = await browser.call("POST", "/api/account/register", { name, password: secret });
    assert.equal(status, 400, JSON.stringify([name, secret]));
    assert.ok(body.detail.length > 10);
  }
  await makeLearner(address, "Colile");
  assert.equal((await browser.call("POST", "/api/account/register", { name: "colile", password })).status, 409);
});

test("a new password ends every other login", async (t) => {
  const address = await startServer(t);
  const here = await makeLearner(address, "Colile");
  const elsewhere = makeBrowser(address);
  await elsewhere.call("POST", "/api/account/login", { name: "Colile", password });
  assert.equal((await here.call("POST", "/api/account/password", { old: "not this one", password: "a new long password" })).status, 403);
  assert.equal((await here.call("POST", "/api/account/password", { old: password, password: "a new long password" })).status, 200);
  assert.equal((await here.call("GET", "/api/me")).body.name, "Colile");
  assert.equal((await elsewhere.call("GET", "/api/me")).body.name, null);
  assert.equal((await elsewhere.call("POST", "/api/account/login", { name: "Colile", password })).status, 401);
});

test("removing an account needs the password and removes everything", async (t) => {
  const address = await startServer(t);
  const learner = await makeLearner(address, "Colile");
  await learner.call("POST", "/api/programs", { name: "mine", source: "show 1" });
  assert.equal((await learner.call("POST", "/api/account/remove", { password: "not this one" })).status, 403);
  assert.equal((await learner.call("POST", "/api/account/remove", { password })).status, 200);
  assert.equal((await learner.call("GET", "/api/me")).body.name, null);
  const again = await makeLearner(address, "Colile");
  assert.deepEqual((await again.call("GET", "/api/programs")).body, []);
});

test("a login ends after its time, and nothing readable is stored", async () => {
  const store = openStore(":memory:");
  let time = 1000;
  const accounts = makeAccounts(store, { loginDays: 1 }, () => time);
  const { code } = await accounts.register("Colile", password);
  assert.equal(accounts.who(code).name, "Colile");
  assert.ok(!store.accountByName("Colile").password.includes(password));
  assert.equal(store.accountByLogin(code, time), undefined, "the stored code is not the one the browser holds");
  time += 86_400_000;
  assert.equal(accounts.who(code), undefined);
  assert.equal(accounts.who(undefined), undefined);
  store.close();
});
