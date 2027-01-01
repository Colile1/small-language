/**
 * File: files.js
 * Purpose: The files the server hands out: pages, the guide and the sample programs.
 * Author: Colile
 */
import { readdirSync, readFileSync } from "node:fs";
import { extname, join } from "node:path";
import { root } from "./config.js";

const types = {
  ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml", ".png": "image/png", ".webmanifest": "application/manifest+json",
};
const pagesFolder = join(root, "web", "pages");

/**
 * Find a page file. Only names that are in the folder are ever opened, so no path can lead outside it.
 * Inputs: path from the address. Output: { type, content } or undefined.
 */
export function findPage(path) {
  const name = path === "/" ? "index.html" : path.slice(1);
  if (!types[extname(name)] || !readdirSync(pagesFolder).includes(name)) return undefined;
  return { type: types[extname(name)], content: readFileSync(join(pagesFolder, name)) };
}

/** The language guide as it is written in docs. Output: Markdown text. */
export const guide = () => readFileSync(join(root, "docs", "GUIDE.md"), "utf8");

/** The sample programs. Output: a list of { name, source }. */
export function samples() {
  const folder = join(root, "samples");
  return readdirSync(folder).filter((name) => name.endsWith(".small")).sort()
    .map((name) => ({ name: name.slice(0, -".small".length), source: readFileSync(join(folder, name), "utf8").replaceAll("\r\n", "\n") }));
}
