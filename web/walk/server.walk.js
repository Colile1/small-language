/**
 * File: server.walk.js
 * Purpose: Walk through the version with accounts like a learner. It needs "npm run setup" first.
 * Author: Colile
 */
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { password, startServer } from "../test/helper.js";
import { accessibility, none, openReader, run, settled, startBrowser, write } from "./helper.js";

let browser;
before(async () => { browser = await startBrowser(); });
after(() => browser?.close());

test("a learner makes an account, saves, logs out, and nobody else sees the work", async (t) => {
  const address = `${await startServer(t)}/`;
  const { page, troubles } = await openReader(t, browser, `${address}programs.html`);
  page.on("dialog", (dialog) => dialog.accept());
  await page.getByRole("link", { name: "Log in or make an account" }).click();
  await page.locator("#register").waitFor();
  none(await accessibility(page), "account page of a visitor");
  const form = page.locator("#register");
  await form.getByLabel("Name").fill("Colile");
  await form.getByLabel("Password").fill(password);
  await form.getByRole("button").click();
  await page.waitForURL(/programs\.html$/);
  await page.getByText("Nothing saved yet.").waitFor();

  await page.goto(`${address}editor.html`);
  await write(page, "show 6 * 7");
  assert.match(await run(page), /^42/);
  await page.getByLabel("Name of the program").fill("mine");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.getByText("mine is saved.").waitFor();
  for (const name of ["", "editor.html", "lessons.html", "lesson.html?id=show", "programs.html", "guide.html", "about.html", "privacy.html", "account.html", "no/such/page"]) {
    await page.goto(address + name);
    await settled(page);
    none(await accessibility(page), name || "home");
  }
  await page.goto(`${address}privacy.html`);
  await page.getByText("This site knows a name you choose and the work you save.").waitFor();
  assert.equal(await page.getByText("This site collects nothing about you.").isVisible(), false);

  await page.getByRole("button", { name: "Log out" }).click();
  await page.locator("#login").waitFor();
  assert.equal(await page.evaluate(() => localStorage.length + sessionStorage.length), 0, "nothing stays in the browser");
  await page.goto(`${address}editor.html?program=1`);
  await page.waitForURL(/account\.html/);
  none(troubles.filter((one) => !/40[14]/.test(one)), "troubles");
});
