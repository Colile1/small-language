/**
 * File: helper.js
 * Purpose: Start a real browser and a copy of GitHub Pages, and watch for anything a reader should never meet.
 * Author: Colile
 */
import assert from "node:assert/strict";
import { readFileSync, existsSync, statSync } from "node:fs";
import { createHash } from "node:crypto";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { extname, join, normalize } from "node:path";
import { root } from "../server/config.js";

const tools = createRequire(join(root, "local", "walk", "package.json"));
const engine = process.env.BROWSER ?? "chromium";
const axe = readFileSync(tools.resolve("axe-core/axe.min.js"), "utf8");
const types = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".wasm": "application/wasm", ".webmanifest": "application/manifest+json" };

/** Whether Tab goes to links. Safari skips them unless the reader changed a setting; its engine on Linux, as on GitHub, does not. */
export const tabFindsLinks = engine !== "webkit" || process.platform === "linux";

/** Firefox says this about its own inner order of work after a message box. It is not about the page. */
const notOurs = "The execution of microtasks on this page was reordered";

/** Start the browser. CHANNEL chooses one that is installed already, such as chrome or msedge. */
export const startBrowser = () => tools("playwright")[engine].launch({ channel: process.env.CHANNEL });

/**
 * Hand out a folder the way GitHub Pages does, under /small-language/.
 * Output: { address, asked: every address asked for, use(folder), stop() }.
 */
export async function startPages(folder) {
  let from = folder;
  const asked = [];
  const server = createServer((request, response) => {
    asked.push(request.url);
    const path = decodeURIComponent(request.url.split("?")[0]).replace(/^\/small-language\//, "/").replace(/\/$/, "/index.html");
    const file = join(from, normalize(path));
    const found = file.startsWith(from) && existsSync(file) && statSync(file).isFile();
    const content = readFileSync(found ? file : join(from, "404.html"));
    const mark = `"${createHash("sha256").update(content).digest("hex")}"`;
    const known = found && request.headers["if-none-match"] === mark; // The browser has this very file already.
    response.writeHead(known ? 304 : found ? 200 : 404, { "Content-Type": found ? types[extname(file)] : "text/html", "Cache-Control": "max-age=600", ETag: mark });
    response.end(known ? undefined : content);
  });
  await new Promise((ready) => server.listen(0, "localhost", ready));
  return {
    address: `http://localhost:${server.address().port}/small-language/`,
    asked,
    use: (other) => { from = other; },
    stop: () => new Promise((done) => { server.close(done); server.closeAllConnections(); }),
  };
}

/**
 * Open a reader's window with empty storage. It closes with the test.
 * Inputs: the test, the browser, the first address, options such as the size of the window.
 * Output: { page, context, troubles }. Troubles are errors, failed requests and requests to other addresses.
 */
export async function openReader(t, browser, address, options = {}) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, ...options });
  const troubles = [];
  context.on("page", (page) => {
    page.on("console", async (message) => {
      if (!["error", "warning"].includes(message.type()) || message.text().includes(notOurs)) return;
      const at = troubles.push(`${message.type()} on ${page.url()}: ${message.text()}`) - 1;
      // Firefox gives an error as an object, whose own words say more.
      const words = await Promise.all(message.args().map((one) => one.evaluate((value) => (value instanceof Error ? `${value} ${value.stack}` : String(value))).catch(() => "")));
      if (words.length > 0) troubles[at] += ` ${words.join(" ")}`;
    });
    page.on("pageerror", (error) => troubles.push(`error: ${error.message}`));
    page.on("request", (request) => { if (!/^(blob|data):/.test(request.url()) && new URL(request.url()).origin !== new URL(address).origin) troubles.push(`asked another address: ${request.url()}`); });
  });
  const page = await context.newPage();
  t.after(() => context.close());
  await page.goto(address);
  await settled(page); // Leaving a page while it loads gives errors about downloads that were cut off.
  return { page, context, troubles };
}

/** Let axe look for accessibility problems. Output: a list of them, empty when it finds none. */
export async function accessibility(page) {
  await page.evaluate(axe);
  const { violations } = await page.evaluate(() => globalThis.axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"] }));
  return violations.flatMap(({ id, nodes }) => nodes.map((node) => `${id}: ${node.target.join(" ")} ${node.any.concat(node.all, node.none).map(({ message }) => message).join("; ")}`));
}

/** Find anything that sticks out of the page or out of its card. What can be scrolled sideways may be wide. Output: a list. */
export const tooWide = (page) => page.evaluate(() => {
  const whole = document.documentElement;
  const sticksOut = (one) => one.getBoundingClientRect().right > one.closest(".card").getBoundingClientRect().right;
  const parts = [...document.querySelectorAll(".card *")].filter((one) => !one.closest("pre, .editor, .table-scroll") && sticksOut(one));
  return [...(whole.scrollWidth > whole.clientWidth ? ["the page"] : []), ...parts.map((one) => `${one.tagName} ${one.id}`)];
});

/** Wait until the page has shown everything it fetches. */
export const settled = (page) => page.waitForLoadState("networkidle");

/** Replace the program in the editor, as a reader would. */
export async function write(page, source) {
  await page.getByLabel("Your program").fill(source);
}

/** Press Run and wait for the result. Output: the text shown. */
export async function run(page) {
  await page.getByRole("button", { name: "Run", exact: true }).click();
  const output = page.locator("#output");
  await output.getByText(/Finished in|described above|showed nothing/).first().waitFor();
  return output.innerText();
}

/** Fail with the whole list when there is anything in it. */
export const none = (list, where) => assert.deepEqual(list, [], where);
