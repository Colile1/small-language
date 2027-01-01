/**
 * File: server.js
 * Purpose: Put the parts together and answer requests.
 * Author: Colile
 */
import { createServer } from "node:http";
import { makeAccounts } from "./accounts.js";
import { makeApi } from "./api.js";
import { findPage, guide, samples } from "./files.js";
import { mostWorkBytes, readBody, readLogin, refuseOtherSites, send, sendJson } from "./http.js";
import { makeLanguage } from "./language.js";
import { Refusal } from "./problem.js";
import { makePrograms } from "./programs.js";
import { openStore } from "./store.js";

/** Make a server that is not listening yet. Inputs: settings from config.js. Output: the server; closing it closes the database. */
export function makeServer(settings) {
  const store = openStore(settings.database);
  const accounts = makeAccounts(store, settings);
  const answer = makeApi({
    store, settings, accounts,
    content: { guide, samples },
    language: makeLanguage(settings),
    programs: makePrograms(store, settings),
  });

  async function handle(request, response) {
    const path = request.url.split("?")[0];
    const reading = request.method === "GET" || request.method === "HEAD";
    if (!path.startsWith("/api/")) {
      const found = reading ? findPage(path) : undefined;
      const page = found ?? findPage("/404.html");
      return send(response, found ? 200 : 404, page.type, request.method === "HEAD" ? undefined : page.content, { "Cache-Control": "no-cache" });
    }
    if (!reading) refuseOtherSites(request);
    // Only somebody with an account may send a file with all their work.
    const large = path === "/api/work" && accounts.who(readLogin(request));
    const body = reading ? {} : await readBody(request, large ? mostWorkBytes : undefined);
    const { status, value, headers } = await answer({ method: request.method, path, body, login: readLogin(request), address: request.socket.remoteAddress });
    return sendJson(response, status, value, headers);
  }

  const server = createServer((request, response) => {
    handle(request, response).catch((error) => {
      const known = error instanceof Refusal;
      if (!known) console.error(error);
      if (response.headersSent || response.destroyed) return response.destroy();
      return sendJson(response, known ? error.status : 500, { detail: known ? error.message : "The server made a mistake. It has been written down in its window." });
    });
  });
  server.requestTimeout = 30_000;
  server.on("close", () => store.close());
  return server;
}
