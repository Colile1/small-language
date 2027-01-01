/**
 * File: static-page.js
 * Purpose: Turn a page made for the server into one for GitHub Pages, which only hands out files.
 * Author: Colile
 */

/** Where the site is. The page for a wrong address needs full addresses, because it can appear at any depth. */
export const siteAddress = new URL("https://colile1.github.io/small-language/");

// GitHub Pages cannot send safety headers, so each page carries its own rule about what it may load.
const safety = "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; manifest-src 'self'; form-action 'none'; base-uri 'none'";

/** An element that is only meant for the server version: on one line, or up to the closing tag at the same depth. */
const serverOnly = /^( *)<(\w+)[^>\n]* data-only="server"[^>\n]*>(?:[^\n]*<\/\2>|[\s\S]*?\n\1<\/\2>)\n/gm;

/** Replace exactly one piece of a page, or stop: a page that changed must not be published half right. */
function replaceOnce(text, old, fresh) {
  if (text.split(old).length !== 2) throw new Error(`Expected exactly one ${old}`);
  return text.replace(old, () => fresh);
}

/** What other apps show when somebody shares a link to the page. Inputs: the HTML, its file name. Output: HTML. */
function preview(page, name) {
  const title = /<title>(.*)<\/title>/.exec(page)[1];
  const description = /<meta name="description" content="([^"]*)">/.exec(page)[1];
  const facts = { title, description, type: "website", url: new URL(name.replace(/^index\.html$/, ""), siteAddress), image: new URL("icon-512.png", siteAddress) };
  return Object.entries(facts).map(([key, text]) => `  <meta property="og:${key}" content="${text}">\n`).join("");
}

/** Inputs: the HTML for the server, its file name. Output: the HTML for GitHub Pages. */
export function withoutServer(original, name) {
  const page = original.replaceAll("\r\n", "\n");
  const wrongAddress = name === "404.html";
  const steps = [
    ['<meta charset="utf-8">', `<meta charset="utf-8">\n  <meta http-equiv="Content-Security-Policy" content="${safety}">`],
    [`        <li><a href="${wrongAddress ? "/" : ""}account.html">Account</a></li>\n`, ""],
  ];
  if (!wrongAddress) {
    steps.push(["</title>\n", `</title>\n${preview(page, name)}`]);
    steps.push(['<script src="common.js"></script>', '<script src="common.js"></script>\n  <script src="browser/call.js"></script>']);
    steps.push(["</body>", '  <script src="browser/update.js"></script>\n</body>']);
  }
  const changed = steps.reduce((text, [old, fresh]) => replaceOnce(text, old, fresh), page)
    .replace(serverOnly, "").replaceAll(' data-only="browser" hidden', "");
  const result = wrongAddress ? changed.replace(/(href|src)="\//g, `$1="${siteAddress.pathname}`) : changed;
  if (/data-only|account\.html/.test(result)) throw new Error(`${name} still holds something for the server version.`);
  return result;
}
