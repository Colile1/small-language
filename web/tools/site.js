/**
 * File: site.js
 * Purpose: Put the browser version together in local/site:  npm run site
 * Author: Colile
 */
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { root } from "../server/config.js";
import { guide, samples } from "../server/files.js";

export const wasm = join(root, "local", "small.wasm");
const web = join(root, "web");
const shared = ["api.js", "http.js", "limiter.js", "limits.js", "problem.js", "programs.js"];

// GitHub Pages cannot send safety headers, so each page carries its own rule about what it may load.
const safety = "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; style-src 'self'; img-src data:; connect-src 'self'; form-action 'none'; base-uri 'none'";

/** Replace exactly one piece of a page, or stop: a page that changed must not be published half right. */
function replaceOnce(text, old, fresh) {
  if (text.split(old).length !== 2) throw new Error(`Expected exactly one ${old}`);
  return text.replace(old, () => fresh);
}

/** Turn a page for the server into one that needs none. Inputs: the HTML. Output: the HTML. */
export function withoutServer(page) {
  const steps = [
    ['<meta charset="utf-8">', `<meta charset="utf-8">\n  <meta http-equiv="Content-Security-Policy" content="${safety}">`],
    ['<script src="common.js"></script>', '<script src="common.js"></script>\n  <script src="browser/call.js"></script>'],
    ['        <li><a href="account.html">Account</a></li>\n', ""],
  ];
  return steps.reduce((text, [old, fresh]) => replaceOnce(text, old, fresh), page.replaceAll("\r\n", "\n"));
}

/** Build the site. Inputs: the folder to fill; anything in it is removed first. */
export function buildSite(folder) {
  rmSync(folder, { recursive: true, force: true });
  for (const part of ["server", "lessons", "browser"]) mkdirSync(join(folder, part), { recursive: true });
  const copy = (from, names, to) => names.forEach((name) => copyFileSync(join(from, name), join(to, name)));
  const scripts = (from) => readdirSync(from).filter((name) => name.endsWith(".js"));

  const pages = readdirSync(join(web, "pages")).filter((name) => !/^account\.|\.md$/.test(name));
  copy(join(web, "pages"), pages.filter((name) => !name.endsWith(".html")), folder);
  for (const name of pages.filter((one) => one.endsWith(".html"))) writeFileSync(join(folder, name), withoutServer(readFileSync(join(web, "pages", name), "utf8")));
  copy(join(web, "server"), shared, join(folder, "server"));
  copy(join(web, "lessons"), scripts(join(web, "lessons")), join(folder, "lessons"));
  copy(join(web, "browser"), scripts(join(web, "browser")), join(folder, "browser"));
  writeFileSync(join(folder, "content.json"), JSON.stringify({ guide: guide(), samples: samples() }));
  if (existsSync(wasm)) copyFileSync(wasm, join(folder, "small.wasm"));
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (!existsSync(wasm)) {
    console.error("local/small.wasm is missing. GitHub builds it; see .github/workflows/pages.yml.");
    process.exit(1);
  }
  buildSite(join(root, "local", "site"));
  console.log(`Site: ${join(root, "local", "site")}`);
}
