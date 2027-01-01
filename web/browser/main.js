/**
 * File: main.js
 * Purpose: Answer the pages' requests inside the browser, with the same rules as the server.
 * Author: Colile
 */
import { makeApi } from "../server/api.js";
import { limits } from "../server/limits.js";
import { Refusal } from "../server/problem.js";
import { makePrograms } from "../server/programs.js";
import { makeLanguage } from "./language.js";
import { makeStore } from "./store.js";

/** Put the parts together. Output: the function that answers requests. */
async function start() {
  const { guide, samples } = await (await fetch(new URL("../content.json", import.meta.url))).json();
  const store = makeStore(localStorage);
  const startWorker = () => new Worker(new URL("./worker.js", import.meta.url), { type: "module" });
  return makeApi({
    store,
    language: makeLanguage(limits.killAfter, startWorker),
    programs: makePrograms(store, limits),
    accounts: { who: () => ({ id: 1, name: "this browser" }) },
    settings: { ...limits, accounts: false },
    content: { guide: () => guide, samples: () => samples },
  });
}

const api = start();

/** Answer one request. Inputs: address, { method, body }. Output: the value; a refusal is thrown with its message. */
export async function answer(path, { method = "GET", body = {} } = {}) {
  try {
    return (await (await api)({ method, path, body, address: "here" })).value;
  } catch (error) {
    if (error instanceof Refusal) throw new Error(error.message);
    console.error(error);
    throw new Error("Something in this page is broken. Load it again.");
  }
}
