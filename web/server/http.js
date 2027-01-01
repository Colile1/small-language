/**
 * File: http.js
 * Purpose: Read requests and write answers safely. Knows nothing about programs or accounts.
 * Author: Colile
 */
import { Refusal } from "./problem.js";

const mostBytes = 200_000;
/** For a file with all work of one person: 100 programs of 20,000 letters, some of which take more than one byte. */
export const mostWorkBytes = 10_000_000;

const safety = {
  "Content-Security-Policy": "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; manifest-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "same-origin",
  "Cross-Origin-Opener-Policy": "same-origin",
  "Cross-Origin-Resource-Policy": "same-origin",
};

/** Send an answer. Inputs: response, status, content type, content, extra headers. */
export function send(response, status, type, content, headers = {}) {
  response.writeHead(status, { ...safety, "Cache-Control": "no-store", "Content-Type": type, ...headers });
  response.end(content);
}

export const sendJson = (response, status, value, headers) => send(response, status, "application/json; charset=utf-8", JSON.stringify(value), headers);

/**
 * Refuse a change that another website asked the browser to make. Such a site cannot set the JSON type
 * without permission, and the browser names the site in Origin.
 */
export function refuseOtherSites(request) {
  const { origin, host } = request.headers;
  const other = origin !== undefined && (!URL.canParse(origin) || new URL(origin).host !== host);
  if (other || request.headers["sec-fetch-site"] === "cross-site") throw new Refusal(403, "This request came from another website and was refused.");
  if (!/^application\/json\b/.test(request.headers["content-type"] ?? "")) throw new Refusal(415, "Send JSON.");
}

/** Read a JSON object from a request. Inputs: the request, the most bytes. Output: the object. */
export async function readBody(request, most = mostBytes) {
  const pieces = [];
  let size = 0;
  for await (const piece of request) {
    size += piece.length;
    // Reading goes on without keeping anything, so the sender gets the reason instead of a cut connection.
    if (size <= most) pieces.push(piece);
    if (size > most + mostWorkBytes) request.destroy();
  }
  if (size > most) throw new Refusal(413, "This is too large to send.");
  let body;
  try {
    body = JSON.parse(Buffer.concat(pieces).toString("utf8"));
  } catch {
    throw new Refusal(400, "The request is not valid JSON.");
  }
  if (body === null || typeof body !== "object" || Array.isArray(body)) throw new Refusal(400, "The request must be a JSON object.");
  return body;
}

const cookieName = "small_login";

/** The login code a browser sent. Output: the code or undefined. */
export function readLogin(request) {
  const pair = (request.headers.cookie ?? "").split(";").map((part) => part.trim()).find((part) => part.startsWith(`${cookieName}=`));
  return pair?.slice(cookieName.length + 1);
}

/** A header that stores the login code out of reach of scripts, or removes it when there is no code. */
export function loginCookie(code, { loginDays, secureCookies }) {
  const age = code ? loginDays * 86_400 : 0;
  return { "Set-Cookie": `${cookieName}=${code ?? ""}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${age}${secureCookies ? "; Secure" : ""}` };
}
