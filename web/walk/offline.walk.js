/**
 * File: offline.walk.js
 * Purpose: The browser version works without internet, and a new version arrives without mixing with the old one.
 * Author: Colile
 */
import assert from "node:assert/strict";
import { appendFileSync, cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { root } from "../server/config.js";
import { writeOffline } from "../tools/site.js";
import { none, openReader, run, settled, startBrowser, startPages, write } from "./helper.js";

const site = join(root, "local", "site");
let browser;

before(async () => { browser = await startBrowser(); });
after(() => browser?.close());

/** Wait until the browser has kept the whole site. */
const kept = (page) => page.evaluate(async () => {
  const { active } = await navigator.serviceWorker.ready;
  if (active.state !== "activated") await new Promise((done) => active.addEventListener("statechange", done));
});

/** Copy the site and change one file. Inputs: the test, whether the list of files is made again. Output: the folder. */
function newVersion(t, complete = true) {
  const folder = mkdtempSync(join(tmpdir(), "small-site-"));
  t.after(() => rmSync(folder, { recursive: true }));
  cpSync(site, folder, { recursive: true });
  const about = join(folder, "about.html");
  writeFileSync(about, readFileSync(about, "utf8").replace("About this site</h1>", "About this newer site</h1>"));
  writeOffline(folder);
  if (!complete) appendFileSync(join(folder, "theme.css"), "/* does not match the list */\n");
  return folder;
}

test("with the network off, every page opens, a program runs, and work is saved", async (t) => {
  const pages = await startPages(site);
  const { page, troubles } = await openReader(t, browser, pages.address);
  await kept(page);
  await pages.stop();
  for (const name of ["lessons.html", "lesson.html?id=names", "guide.html", "about.html", "privacy.html", "programs.html", "editor.html", ""]) {
    await page.goto(pages.address + name);
    await page.locator("h1").first().waitFor();
    await settled(page);
  }
  await page.goto(`${pages.address}editor.html`);
  await write(page, "show 20 + 1");
  assert.match(await run(page), /^21/);
  await page.getByLabel("Name of the program").fill("offline");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.getByText("offline is saved.").waitFor();
  none(troubles, "troubles");
  await page.goto(`${pages.address}no/such/page`);
  await page.getByText("There is no page at this address").waitFor();
});

test("a new version waits for the reader, and for other tabs of the site", async (t) => {
  const pages = await startPages(site);
  t.after(pages.stop);
  const { page, context, troubles } = await openReader(t, browser, `${pages.address}about.html`);
  await kept(page);
  pages.use(newVersion(t));
  await page.reload();
  const use = page.getByRole("button", { name: "Use it now" });
  await use.waitFor();
  assert.equal(await page.locator("h1").innerText(), "About this site", "the old version stays until the reader chooses");

  const other = await context.newPage();
  await other.goto(`${pages.address}guide.html`);
  await use.click();
  await page.getByText("Close the other tabs of this site first").waitFor();
  await other.close();
  await use.click();
  await page.getByText("About this newer site").waitFor();
  assert.equal(await page.locator("#new-version").count(), 0);
  assert.equal((await page.evaluate(() => caches.keys())).length, 1, "the old version is removed");
  none(troubles, "troubles");
});

test("the first visit works while the site is being kept, time after time", async (t) => {
  const pages = await startPages(site);
  t.after(pages.stop);
  for (let n = 1; n <= 6; n += 1) {
    const { page, context, troubles } = await openReader(t, browser, pages.address);
    await page.getByText("Did you mean total?").waitFor({ timeout: 15_000 });
    await kept(page);
    none(troubles, `visit ${n}`);
    await context.close();
  }
});

test("a new version also reaches a page that is still open from the first visit", async (t) => {
  const pages = await startPages(site);
  t.after(pages.stop);
  const { page } = await openReader(t, browser, `${pages.address}about.html`);
  await kept(page);
  pages.use(newVersion(t));
  await page.evaluate(() => navigator.serviceWorker.ready.then((registration) => registration.update()).then(() => {}));
  const use = page.getByRole("button", { name: "Use it now" });
  await use.waitFor();
  await page.waitForTimeout(1000);
  assert.equal(await page.locator("h1").innerText(), "About this site", "the page does not change by itself");
  await use.click();
  await page.getByText("About this newer site").waitFor();
});

test("a version that is not complete is never used", async (t) => {
  const pages = await startPages(site);
  t.after(pages.stop);
  const { page } = await openReader(t, browser, `${pages.address}about.html`);
  await kept(page);
  pages.use(newVersion(t, false));
  const failed = await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready;
    await registration.update().catch(() => {});
    const worker = registration.installing ?? registration.waiting;
    if (!worker) return true;
    if (worker.state !== "installing") return worker.state === "redundant";
    return new Promise((done) => worker.addEventListener("statechange", () => done(worker.state === "redundant")));
  });
  assert.ok(failed);
  await page.reload();
  assert.equal(await page.locator("#new-version").count(), 0);
});
