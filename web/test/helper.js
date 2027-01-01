/**
 * File: helper.js
 * Purpose: Start a real server for a test, with an empty database in memory, and talk to it like a browser.
 * Author: Colile
 */
import { program } from "../server/config.js";
import { limits } from "../server/limits.js";
import { makeServer } from "../server/server.js";

export const password = "correct horse battery";

/** Start a server on a free port. Inputs: the test (the server stops with it), changed settings. Output: its address. */
export async function startServer(test, changes = {}) {
  const server = makeServer({ ...limits, program, database: ":memory:", secureCookies: false, accounts: true, ...changes });
  await new Promise((ready) => server.listen(0, "127.0.0.1", ready));
  test.after(() => { server.close(); server.closeAllConnections(); });
  return `http://127.0.0.1:${server.address().port}`;
}

/** A browser that remembers its login. Output: call(method, path, body, headers) giving { status, body, headers }. */
export function makeBrowser(address) {
  let cookie = "";
  const call = async (method, path, body, headers = {}) => {
    const response = await fetch(address + path, {
      method,
      headers: { ...(method === "GET" ? {} : { "Content-Type": "application/json" }), cookie, ...headers },
      body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
    });
    const set = response.headers.get("set-cookie");
    if (set) cookie = set.split(";")[0];
    const text = await response.text();
    return { status: response.status, headers: response.headers, body: response.headers.get("content-type").startsWith("application/json") ? JSON.parse(text) : text };
  };
  return { call, cookie: () => cookie, useCookie: (value) => { cookie = value; } };
}

/** A browser that is logged in to a new account. */
export async function makeLearner(address, name) {
  const browser = makeBrowser(address);
  const { status } = await browser.call("POST", "/api/account/register", { name, password });
  if (status !== 201) throw new Error(`Could not register ${name}: ${status}`);
  return browser;
}
