/**
 * File: pages.test.js
 * Purpose: The pages fit together: same navigation everywhere, only files that exist, and the language's own words in the editor.
 * Author: Colile
 */
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { root } from "../server/config.js";

const folder = join(root, "web", "pages");
const files = readdirSync(folder);
const pages = files.filter((name) => name.endsWith(".html")).map((name) => ({ name, text: readFileSync(join(folder, name), "utf8").replaceAll("\r\n", "\n") }));

/** One part of a page, without what may differ: the mark of the current page, and / before addresses. */
const part = (text, tag) => new RegExp(`<${tag}[\\s\\S]*?</${tag}>`).exec(text)[0].replace(/ class="active"| aria-current="page"/g, "").replaceAll('href="/', 'href="');

test("every page has the same navigation and footer, its own title and its own description", () => {
  const find = (pattern) => pages.map(({ name, text }) => pattern.exec(text)?.[1] ?? assert.fail(`${name}: ${pattern}`));
  for (const tag of ["nav", "footer"]) assert.equal(new Set(pages.map(({ text }) => part(text, tag))).size, 1, tag);
  for (const pattern of [/<title>(.+) - colile's_small_language<\/title>/, /<meta name="description" content="([^"]{20,160})">/]) assert.equal(new Set(find(pattern)).size, pages.length, String(pattern));
});

test("a page marks itself in the navigation, when it is there", () => {
  for (const { name, text } of pages) {
    const marked = /href="([^"]+)" class="active" aria-current="page"/.exec(text)?.[1];
    assert.equal(marked, text.includes(`<li><a href="${name}"`) ? name : undefined, name);
  }
});

test("every page loads only files that exist, and has no script or style inside it", () => {
  for (const { name, text } of pages) {
    for (const [, target] of text.matchAll(/(?:src|href)="\/?([^"#?:]+)[^"]*"/g)) if (target !== "https") assert.ok(files.includes(target), `${name} asks for ${target}`);
    assert.doesNotMatch(text, /<script>|<style|\sstyle=|\son[a-z]+=/, `${name}: the browser would block this`);
  }
});

test("scripts and the web manifest lead only to pages and icons that exist", () => {
  for (const name of files.filter((one) => one.endsWith(".js"))) {
    for (const [, target] of readFileSync(join(folder, name), "utf8").matchAll(/["'`]([a-z-]+\.html)/g)) assert.ok(files.includes(target), `${name} leads to ${target}`);
  }
  const { icons, start_url } = JSON.parse(readFileSync(join(folder, "app.webmanifest"), "utf8"));
  for (const name of [start_url, ...icons.map(({ src }) => src)]) assert.ok(files.includes(name), name);
});

test("sentences for one version only are on pages that know which version they are in", () => {
  for (const { name, text } of pages.filter((one) => one.text.includes("data-only"))) {
    assert.match(text, /src="page\.js"/, name);
    for (const [mark] of text.matchAll(/<[^>]*data-only[^>]*>/g)) assert.match(mark, /data-only="(browser|server)" hidden>$/, `${name}: ${mark}`);
  }
});

test("the editor colours exactly the words of the language", () => {
  const words = (path, pattern) => [...pattern.exec(readFileSync(join(root, path), "utf8"))[1].matchAll(/"(\w+)"/g)].map(([, word]) => word);
  assert.deepEqual(words("web/pages/colours.js", /keywords = new Set\(\[(.*)\]\)/), words("src/Small/Lexer.hs", /^keywords = \[(.*)\]/m));
});
