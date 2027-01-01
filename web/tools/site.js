/**
 * File: site.js
 * Purpose: Put the browser version together in local/site:  npm run site
 * Author: Colile
 */
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { root } from "../server/config.js";
import { guide, samples } from "../server/files.js";
import { withoutServer } from "./static-page.js";

export const wasm = join(root, "local", "small.wasm");
const web = join(root, "web");
const shared = ["api.js", "http.js", "limiter.js", "limits.js", "problem.js", "programs.js", "work.js"];

const hashOf = (content) => createHash("sha256").update(content).digest("base64");

/**
 * Write the service worker, which keeps exactly these files. Its version changes when any file changes,
 * and the browser checks each file against its hash. Input: the folder with the finished site.
 */
export function writeOffline(folder) {
  const names = readdirSync(folder, { recursive: true }).map((name) => name.replaceAll("\\", "/")).filter((name) => /\.\w+$/.test(name) && name !== "sw.js").sort();
  const files = Object.fromEntries(names.map((name) => [name, `sha256-${hashOf(readFileSync(join(folder, name)))}`]));
  const worker = readFileSync(join(web, "browser", "sw.js"), "utf8");
  const version = hashOf(JSON.stringify(files) + worker).replace(/\W/g, "").slice(0, 16);
  writeFileSync(join(folder, "sw.js"), `const version = "${version}";\nconst files = ${JSON.stringify(files, null, 1)};\n${worker}`);
}

/** Build the site. Inputs: the folder to fill; anything in it is removed first. */
export function buildSite(folder) {
  rmSync(folder, { recursive: true, force: true });
  for (const part of ["server", "lessons", "browser"]) mkdirSync(join(folder, part), { recursive: true });
  const copy = (from, names, to) => names.forEach((name) => copyFileSync(join(from, name), join(to, name)));
  const scripts = (from) => readdirSync(from).filter((name) => name.endsWith(".js") && name !== "sw.js");

  const pages = readdirSync(join(web, "pages")).filter((name) => !/^account\.|\.md$/.test(name));
  copy(join(web, "pages"), pages.filter((name) => !name.endsWith(".html")), folder);
  for (const name of pages.filter((one) => one.endsWith(".html"))) writeFileSync(join(folder, name), withoutServer(readFileSync(join(web, "pages", name), "utf8"), name));
  copy(join(web, "server"), shared, join(folder, "server"));
  copy(join(web, "lessons"), scripts(join(web, "lessons")), join(folder, "lessons"));
  copy(join(web, "browser"), scripts(join(web, "browser")), join(folder, "browser"));
  writeFileSync(join(folder, "content.json"), JSON.stringify({ guide: guide(), samples: samples() }));
  if (existsSync(wasm)) copyFileSync(wasm, join(folder, "small.wasm"));
  writeOffline(folder);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (!existsSync(wasm)) {
    console.error("local/small.wasm is missing. GitHub builds it; see .github/workflows/pages.yml.");
    process.exit(1);
  }
  buildSite(join(root, "local", "site"));
  console.log(`Site: ${join(root, "local", "site")}`);
}
