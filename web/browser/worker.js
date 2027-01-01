/**
 * File: worker.js
 * Purpose: Run programs away from the page, so a slow one does not freeze it and an endless one can be stopped.
 * Author: Colile
 */
import { runCommand } from "./wasi.js";

/** Fetch and prepare the language. It is kept, so only the first program waits for it. */
async function load() {
  const response = await fetch(new URL("../small.wasm", import.meta.url));
  if (!response.ok) throw new Error(`The language could not be fetched (${response.status}).`);
  return WebAssembly.compile(await response.arrayBuffer());
}

const language = load();
language.then(() => postMessage({ ready: true }), (error) => postMessage({ failed: error.message }));

addEventListener("message", async ({ data: { command, source } }) => {
  try {
    const { output } = await runCommand(await language, ["report", command], source);
    postMessage({ report: JSON.parse(output) });
  } catch (error) {
    postMessage({ broken: String(error) });
  }
});
