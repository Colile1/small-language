/**
 * File: site.walk.js
 * Purpose: Walk through the browser version like a reader: pages, editor, files, links and lessons.
 * Author: Colile
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { root } from "../server/config.js";
import { accessibility, none, openReader, run, settled, startBrowser, startPages, tabFindsLinks, tooWide, write } from "./helper.js";

const everyPage = ["", "editor.html", "lessons.html", "lesson.html?id=show", "programs.html", "guide.html", "about.html", "privacy.html", "no/such/page"];
let browser;
let pages;

before(async () => { [browser, pages] = await Promise.all([startBrowser(), startPages(join(root, "local", "site"))]); });
after(() => Promise.all([browser?.close(), pages?.stop()]));

for (const [size, viewport] of Object.entries({ computer: { width: 1280, height: 900 }, phone: { width: 360, height: 740 } })) {
  test(`every page works on a ${size}: no errors, no other addresses, nothing for axe to find`, async (t) => {
    const { page, troubles } = await openReader(t, browser, pages.address, { viewport });
    for (const name of everyPage) {
      await page.goto(pages.address + name);
      await settled(page);
      none(await accessibility(page), `${name || "home"} on a ${size}`);
      none(await tooWide(page), `too wide: ${name || "home"} on a ${size}`);
      assert.equal(await page.locator("h1").count(), 1, `${name || "home"} has one main heading`);
    }
    none(troubles.filter((one) => !one.includes("404")), "troubles");
  });
}

test("the mistake on the home page can be found and fixed with the keyboard only", async (t) => {
  const { page, troubles } = await openReader(t, browser, pages.address);
  await page.getByText("Did you mean total?").waitFor();
  assert.equal(await page.locator(".editor-colours .wrong").innerText(), "totl");
  none(await accessibility(page), "home with a mistake");
  if (tabFindsLinks) await page.keyboard.press("Tab"); else await page.locator(".skip").focus();
  assert.equal(await page.evaluate(() => document.activeElement.textContent), "Skip to the content");
  await page.keyboard.press("Enter");
  const inEditor = () => page.evaluate(() => document.activeElement.matches("textarea"));
  for (let n = 0; n < 10 && !(await inEditor()); n += 1) await page.keyboard.press("Tab");
  assert.ok(await inEditor(), "Tab reaches the editor");
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.type("total = 5\nshow total");
  await page.keyboard.press("Tab");
  assert.ok(!(await inEditor()), "Tab leaves the editor");
  await page.getByRole("button", { name: "Run", exact: true }).focus();
  await page.keyboard.press("Enter");
  await page.getByText("Fixed.").waitFor();
  none(await accessibility(page), "home after fixing");
  none(troubles, "troubles");
});

test("the colours lie exactly behind the letters, and the whole text is there", async (t) => {
  const { page } = await openReader(t, browser, `${pages.address}editor.html`);
  const long = "é😀 ".repeat(60);
  const source = `type Shape = Circle Number -- a remark\nif_x = if 1 < 2 then "then \\" ${long}" else "b"\n\tshow   fn x -> 3.14\n"open\n${"(".repeat(300)}`;
  await write(page, source);
  const sizes = await page.evaluate(() => {
    const code = document.querySelector(".editor-code");
    const colours = document.querySelector(".editor-colours");
    return { text: colours.textContent, code: code.scrollWidth, colours: colours.getBoundingClientRect().width, top: code.getBoundingClientRect().top - colours.getBoundingClientRect().top };
  });
  assert.equal(sizes.text, source);
  assert.equal(sizes.top, 0);
  assert.ok(Math.abs(sizes.code - sizes.colours) <= 2, `widths ${sizes.code} and ${sizes.colours}`);
  await page.evaluate(() => { document.querySelector(".editor-code").scrollLeft = 200; });
  await page.waitForFunction(() => document.querySelector(".editor-colours").style.transform === "translateX(-200px)");
  assert.deepEqual(await page.locator(".editor-colours .keyword").allInnerTexts(), ["type", "if", "then", "else", "show", "fn"]);
  await write(page, "show (1 +\nshow 2");
  await page.getByText(/Mistake in line/).waitFor();
  assert.equal(await page.locator(".editor-colours .wrong").count(), 1);
  assert.equal(await page.locator(".editor-lines .wrong").count(), 1);
});

test("a program can be saved, downloaded, opened from a file and run", async (t) => {
  const { page, troubles } = await openReader(t, browser, `${pages.address}editor.html`);
  page.on("dialog", (dialog) => dialog.accept());
  await write(page, "show 6 * 7");
  assert.match(await run(page), /^42/);
  none(await accessibility(page), "editor after running");
  await page.getByLabel("Name of the program").fill("six: seven");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.getByText("six: seven is saved.").waitFor();
  const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download as a file" }).click()]);
  assert.match(file.suggestedFilename(), /^six-[ _]seven\.small$/); // Safari's engine writes _ for a space.
  assert.equal(readFileSync(await file.path(), "utf8"), "show 6 * 7");

  await page.locator("#file").setInputFiles({ name: "mine.small", mimeType: "text/plain", buffer: Buffer.from("show \"é\"\r\nshow 2") });
  await page.waitForFunction(() => document.querySelector("textarea").value === "show \"é\"\nshow 2");
  assert.equal(await page.getByLabel("Name of the program").inputValue(), "mine");
  await page.locator("#file").setInputFiles({ name: "picture.png", mimeType: "image/png", buffer: Buffer.from([0x89, 0xff, 0xfe]) });
  await page.getByText("picture.png is not a text file.").waitFor();
  await page.goto(`${pages.address}index.html?program=1`);
  await page.waitForURL(/editor\.html\?program=1$/);
  await page.waitForFunction(() => document.querySelector("textarea").value === "show 6 * 7");
  none(troubles, "troubles");
});

test("all work moves to another browser, and can be deleted from this one", async (t) => {
  const first = await openReader(t, browser, `${pages.address}lesson.html?id=show`);
  first.page.on("dialog", (dialog) => dialog.accept());
  await first.page.getByText("Show one possible answer").click();
  await write(first.page, await first.page.locator("#answer").innerText());
  await first.page.getByRole("button", { name: "Check my answer" }).click();
  await first.page.getByText(/^Right!/).waitFor();
  none(await accessibility(first.page), "a finished lesson");
  await first.page.goto(pages.address);
  await first.page.getByRole("link", { name: /^Go on with lesson 2/ }).waitFor();
  await first.page.goto(`${pages.address}programs.html`);
  const [file] = await Promise.all([first.page.waitForEvent("download"), first.page.getByRole("button", { name: "Download my work" }).click()]);
  assert.match(file.suggestedFilename(), /^small-language-work-\d{4}-\d\d-\d\d\.json$/);
  const work = JSON.parse(readFileSync(await file.path(), "utf8"));
  work.programs.push({ name: "two", source: "show 2", changed: 1 });

  const { page } = await openReader(t, browser, `${pages.address}programs.html`);
  const bring = (text) => page.locator("#work-file").setInputFiles({ name: "work.json", mimeType: "application/json", buffer: Buffer.from(text) });
  await bring(JSON.stringify(work));
  await page.getByText("Added: 1 program and 1 finished lesson.").waitFor();
  await page.getByRole("link", { name: "two" }).waitFor();
  await bring(JSON.stringify(work));
  await page.getByText("Already here: 1 program.").waitFor();
  await bring("{}");
  await page.getByText(/was not made with "Download my work"/).waitFor();
  none(await accessibility(page), "my programs");

  await first.page.getByRole("button", { name: "Delete everything from this browser" }).click();
  await first.page.waitForFunction(() => localStorage.length === 0 && sessionStorage.length === 0);
});

test("a link opens the program somewhere else, without running it or touching that reader's own", async (t) => {
  const sender = await openReader(t, browser, `${pages.address}editor.html`);
  const source = "-- é 😀\nshow \"from a link\"";
  await write(sender.page, source);
  await sender.page.getByRole("button", { name: "Share with a link" }).click();
  const link = await sender.page.getByLabel("Link to this program").inputValue();
  none(await accessibility(sender.page), "editor with a link");

  const { page, troubles } = await openReader(t, browser, `${pages.address}editor.html`);
  const shows = (text) => page.waitForFunction((wanted) => document.querySelector("textarea").value === wanted, text);
  page.on("dialog", (dialog) => dialog.accept());
  await write(page, "show \"my own\"");
  await page.goto(link);
  await shows(source);
  assert.equal(await page.locator("#output .log-view").count(), 0, "it does not run by itself");
  none(await accessibility(page), "editor opened from a link");
  await write(page, "show \"changed\"");
  await page.reload();
  await shows("show \"changed\"");
  await page.getByRole("button", { name: "Open my own program" }).click();
  await shows("show \"my own\"");
  const packed = link.split("#program=")[1];
  none(pages.asked.filter((url) => url.includes(packed.slice(0, 20))), "the program was sent to the server");

  for (const broken of [link.slice(0, -6), `${link.slice(0, -12)}AAAA${link.slice(-8)}`, `${link}!`]) {
    await page.goto("about:blank");
    await page.goto(broken);
    await page.getByText("This link is damaged or not complete.").waitFor();
    await shows("show \"my own\"");
  }
  none(troubles, "troubles");
});
