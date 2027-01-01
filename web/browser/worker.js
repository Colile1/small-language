/**
 * File: worker.js
 * Purpose: Run programs away from the page, so a slow one does not freeze it and an endless one can be stopped.
 * Author: Colile
 */
import { runCommand } from "./wasi.js";

/** Fetch and prepare the language. Input: where the browser may take the file from. */
async function load(cache) {
  const response = await fetch(new URL("../small.wasm", import.meta.url), { cache });
  if (!response.ok) throw new Error(`The language could not be fetched (${response.status}).`);
  return WebAssembly.compile(await response.arrayBuffer());
}

// Safari's engine can hand over a cut-off copy while the service worker fetches the same file, which happens on a
// first visit. So a copy that does not work is fetched once more, past the browser's own cache.
const language = load("default").catch(() => load("no-store"));
language.then(() => postMessage({ ready: true }), (error) => postMessage({ failed: error.message }));

addEventListener("message", async ({ data: { command, source } }) => {
  try {
    const { output } = await runCommand(await language, ["report", command], source);
    postMessage({ report: JSON.parse(output) });
  } catch (error) {
    postMessage({ broken: String(error) });
  }
});
