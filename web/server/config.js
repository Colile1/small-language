/**
 * File: config.js
 * Purpose: Where things are and how much is allowed. Everything can be changed from outside for tests.
 * Author: Colile
 */
import { join, resolve } from "node:path";
import { limits } from "./limits.js";

export const root = resolve(import.meta.dirname, "..", "..");
export const program = join(root, "local", process.platform === "win32" ? "small.exe" : "small");

/**
 * Read a whole number from the environment. A wrong value stops the start, instead of being ignored.
 * Inputs: name, value when it is not set. Output: the number.
 */
function wholeNumber(name, otherwise) {
  const written = process.env[name];
  if (written === undefined) return otherwise;
  const n = Number(written);
  if (!Number.isInteger(n) || n < 0 || n > 65535) throw new Error(`${name} must be a whole number from 0 to 65535, but it is "${written}".`);
  return n;
}

/** Settings for a server started from the command line. Output: the settings. */
export function readConfig() {
  return {
    host: process.env.SMALL_HOST ?? "127.0.0.1",
    port: wholeNumber("SMALL_PORT", 8200),
    // Set to 1 behind an HTTPS proxy, so browsers never send the login over plain HTTP.
    secureCookies: process.env.SMALL_SECURE === "1",
    database: process.env.SMALL_DATABASE ?? join(root, "local", "small.db"),
    program,
    accounts: true,
    ...limits,
  };
}
